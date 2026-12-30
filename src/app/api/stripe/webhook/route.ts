import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import type Stripe from "stripe";
import { getStripeClient } from "@/lib/stripe/client";
import { createAdminClient } from "@/lib/supabase/admin";
import { syncSubscriptionToProfile } from "@/lib/stripe/syncSubscription";
import { cutIfPaymentRefused, looksRefused } from "@/lib/stripe/refusedPayment";
import { creditCheckoutPayment, creditInvoicePayment } from "@/lib/stripe/creditInvoicePayment";
import { notifyIncompletePaymentByCustomerId } from "@/lib/stripe/notifyIncompletePayment";
import { creditAffiliateCommission } from "@/lib/affiliates/creditAffiliateCommission";
import { cancelRemindersAfterPayment } from "@/lib/stripe/checkoutReminder";
import { applyAutoCheckout } from "@/lib/stripe/autoPlan";
import { LIFETIME_SWITCH_KIND, stopReplacedSubscription } from "@/lib/stripe/lifetimeSwitch";
import { applyUpsell, upsellKind } from "@/lib/stripe/applyUpsell";
import { onCancellationScheduled } from "@/lib/churn/outreach";
import { onRefundComment } from "@/lib/refunds/process";
import { sendWelcomeOnce } from "@/lib/subscribers/welcome";
import { COCKPIT_STRIPE_TAG } from "@/lib/admin/cockpit/stripeSnapshot";

export const maxDuration = 30;

async function syncSubscription(subscription: Stripe.Subscription): Promise<{ ok: boolean }> {
  const customerId =
    typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
  const { matched, error } = await syncSubscriptionToProfile(subscription);
  // supabase-js ne throw jamais sur une erreur Postgres, et un update qui ne
  // matche aucune ligne (ex: stripe_customer_id pas encore posé sur le
  // profil au moment où l'event arrive -- customer.subscription.updated est
  // un event À PART de checkout.session.completed, livré sans garantie
  // d'ordre entre les deux, exactement le même piège que invoice.paid déjà
  // corrigé) réussit silencieusement sans rien modifier -- dans les deux
  // cas, sans ce log, un paiement réel resterait invisible sur le dashboard
  // admin sans aucune trace pour comprendre pourquoi (voir la même
  // mésaventure avec la présence "en ligne"). Le filet de secours
  // /premium/success ne couvre que les visiteurs qui atteignent cette page
  // (onglet fermé juste après paiement = aucun filet) -- ça ne suffit pas à
  // soi seul, d'où le retry ci-dessous.
  if (error) {
    console.error("Stripe webhook: syncSubscription update failed", error, { customerId });
    return { ok: false };
  }
  if (!matched) {
    console.error("Stripe webhook: syncSubscription matched no profile", { customerId });
    return { ok: false };
  }

  // Abonnement bloqué en 'incomplete' (première facture jamais confirmée :
  // 3D Secure pas complété, carte refusée au premier essai...) OU en
  // 'past_due' (un RENOUVELLEMENT a échoué sur un abonnement déjà actif
  // jusque-là -- même cause possible, 3D Secure côté banque exigé sur un
  // prélèvement hors session) : dans les deux cas le client perd l'accès
  // Premium sans le savoir tout seul. Avant ce correctif, seul 'incomplete'
  // déclenchait une relance -- un renouvellement en échec ('past_due')
  // n'envoyait STRICTEMENT AUCUNE notification, ni au client ni à personne
  // d'autre : la personne perdait juste son accès en silence. Bug réel
  // trouvé le 2026-09-25 suite à un pic de renouvellements en échec
  // signalé par Nathan (voir RETENTION_AUDIT.md). Idempotent (voir
  // notifyIncompletePaymentOnce), donc sans risque de doublon si le
  // statut oscille entre les deux avant d'être résolu.
  // Paiement refusé = abonnement coupé (Nathan, 4/11 : « paiement refusé, pas
  // récupérable, tu coupes leur abonnement »). Un RENOUVELLEMENT refusé par
  // la banque ou par Radar arrête l'abonnement tout de suite, sans relance ;
  // un passage à Stageio Auto refusé ne coupe rien (l'abonné garde son
  // Premium) ; et les refus que la personne règle elle-même (3D Secure)
  // gardent le parcours ci-dessous.
  // Voir lib/stripe/refusedPayment.ts. Jamais bloquant : en cas d'erreur
  // Stripe, on retombe sur le comportement d'avant.
  if (looksRefused(subscription)) {
    try {
      const refused = await cutIfPaymentRefused(getStripeClient(), subscription);
      if (refused.cut) {
        console.log("Stripe webhook: paiement refusé, abonnement coupé", { customerId, subscription: subscription.id, code: refused.chargeCode });
        return { ok: true };
      }
    } catch (err) {
      console.error("Stripe webhook: coupure après paiement refusé en échec", err instanceof Error ? err.message : err, { customerId });
    }
  }

  if (subscription.status === "incomplete" || subscription.status === "past_due") {
    const { error: notifyError } = await notifyIncompletePaymentByCustomerId(customerId);
    if (notifyError) {
      console.error("Stripe webhook: notifyIncompletePayment failed", notifyError, { customerId });
    }
  }

  return { ok: true };
}

const DASHBOARD_EVENTS = new Set<string>([
  "checkout.session.completed",
  "invoice.paid",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");

  if (!webhookSecret || !signature) {
    return NextResponse.json({ error: "Webhook non configuré." }, { status: 500 });
  }

  const rawBody = await request.text();
  const stripe = getStripeClient();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    return NextResponse.json(
      { error: `Signature invalide : ${err instanceof Error ? err.message : "erreur inconnue"}` },
      { status: 400 },
    );
  }

  // Dashboard admin à jour dès qu'un paiement arrive (29/10, Nathan : « les
  // paiements ne se mettent pas à jour sur le dashboard ») : le relevé
  // Stripe du cockpit, gardé en cache, est jeté et relu au prochain
  // affichage, au lieu d'attendre la fin du cache.
  if (DASHBOARD_EVENTS.has(event.type)) revalidateTag(COCKPIT_STRIPE_TAG, { expire: 0 });

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      // Upsell « candidatures en plus » (11/11) : paiement unique qui n'est
      // PAS un achat à vie (mode "payment" aussi) ; traité à part, avant tout.
      const upsell = upsellKind(session);
      if (upsell) {
        const { ok } = await applyUpsell(session, upsell);
        if (!ok) return NextResponse.json({ error: "Crédit de l'upsell en échec, réessaie." }, { status: 500 });
        break;
      }
      const userId = session.client_reference_id;
      const customerId =
        typeof session.customer === "string" ? session.customer : session.customer?.id;
      const subscriptionId =
        typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      // mode "payment" = achat à vie (40 €, paiement unique -- voir
      // premium/actions.ts) : pas de subscriptionId, jamais de subscription
      // Stripe derrière. On le distingue ici pour logger le bon event
      // analytics et poser directement subscription_status="lifetime" plus
      // bas, plutôt que de laisser cette session tomber dans le vide comme
      // une "subscription_started" sans abonnement.
      const isLifetimePurchase = session.mode === "payment";

      if (userId && customerId) {
        const admin = createAdminClient();
        const { error, count } = await admin
          .from("profiles")
          .update(
            {
              stripe_customer_id: customerId,
              premium_activated_at: new Date().toISOString(),
              ...(isLifetimePurchase ? { subscription_status: "lifetime" } : {}),
            },
            { count: "exact" },
          )
          .eq("id", userId);
        if (error) {
          console.error("Stripe webhook: checkout.session.completed profile update failed", error, {
            userId,
            customerId,
          });
        } else if ((count ?? 0) === 0) {
          // client_reference_id (posé au moment du checkout, voir
          // premium/actions.ts) ne correspond à AUCUN profil -- update
          // silencieusement no-op jusqu'ici (Postgres ne renvoie pas
          // d'erreur pour un UPDATE qui matche 0 ligne), donc stripe_customer_id
          // n'est jamais écrit nulle part. Le syncSubscription juste en
          // dessous échoue alors avec "matched no profile", mais SANS jamais
          // pouvoir se résoudre tout seul (contrairement au vrai cas de
          // course event-sans-garantie-d'ordre documenté plus bas) : aucun
          // futur event ne posera ce stripe_customer_id si ce userId
          // n'existe pas. Trouvé le 04/10 : deux client Stripe coincés dans
          // cet état depuis plusieurs jours, jamais loggé à la source avant
          // ce correctif -- seul le symptôme en aval ("matched no profile")
          // apparaissait, sans dire pourquoi ni que c'était permanent.
          console.error("Stripe webhook: checkout.session.completed no profile matches client_reference_id", {
            userId,
            customerId,
          });
        } else {
          // Stripe réessaie tout l'event si syncSubscription renvoie 409
          // plus bas (ligne ~111) -- sans ce garde-fou, un même
          // abonnement pouvait logger plusieurs "subscription_started"
          // (compteur analytics gonflé, jamais un souci de facturation/
          // accès). Best-effort, comme le reste de ce webhook : une
          // erreur ici ne doit jamais faire échouer l'activation réelle.
          const eventType = isLifetimePurchase ? "lifetime_purchased" : "subscription_started";
          const { data: alreadyLogged } = await admin
            .from("user_events")
            .select("id")
            .eq("user_id", userId)
            .eq("event_type", eventType)
            .contains("metadata", { customerId })
            .limit(1)
            .maybeSingle();
          if (!alreadyLogged) {
            const { error: eventError } = await admin
              .from("user_events")
              .insert({
                user_id: userId,
                event_type: eventType,
                // sessionId : même valeur que dans checkout_opened (paywall, formule et prix d'origine).
                metadata: { customerId, sessionId: session.id, amountCents: session.amount_total, currency: session.currency },
              });
            if (eventError) {
              console.error("Stripe webhook: event insert failed", eventError, { userId, eventType });
            }
          }
          if (isLifetimePurchase) {
            const { error: creditError } = await creditCheckoutPayment(session, customerId);
            if (creditError) {
              console.error("Stripe webhook: lifetime payment credit failed", creditError, { userId, customerId });
            }
          }
        }
      } else {
        console.error("Stripe webhook: checkout.session.completed missing userId or customerId", {
          userId,
          customerId,
        });
      }

      // Payé : la relance « tu y étais presque » programmée à l'ouverture du
      // paiement ne doit jamais partir. Après l'activation du profil, pas
      // avant : recordCheckoutOpened relit ce profil après avoir noté la
      // relance, et l'annule lui-même si le webhook est passé trop tôt.
      if (userId) await cancelRemindersAfterPayment(userId);
      // Formule Auto (24/10) : accès à vie Auto, arrêt de l'ancien abonnement Premium.
      if (userId) await applyAutoCheckout(session, userId);
      // Abonné passé à vie (25/12) : l'ancien abonnement s'arrête maintenant.
      const { ok: stopped } = await stopReplacedSubscription(session);
      if (!stopped) return NextResponse.json({ error: "Ancien abonnement pas encore arrêté, réessaie." }, { status: 500 });
      // Accueil personnel juste après le paiement (29/10, satisfaction) :
      // une fois par compte et par formule, jamais bloquant.
      if (userId && session.payment_status === "paid" && session.metadata?.kind !== LIFETIME_SWITCH_KIND) {
        const { data: welcomeProfile } = await createAdminClient()
          .from("profiles")
          .select("id, email, full_name, looking_for, notify_new_offers, subscription_status")
          .eq("id", userId)
          .maybeSingle();
        if (welcomeProfile) {
          const { error: welcomeError } = await sendWelcomeOnce(createAdminClient(), welcomeProfile, session.metadata?.tier === "auto" ? "auto" : "premium");
          if (welcomeError) console.error("Stripe webhook: welcome email failed", welcomeError, { userId });
        }
      }

      if (subscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        const { ok } = await syncSubscription(subscription);
        if (!ok) {
          return NextResponse.json({ error: "Profil pas encore lié, réessaie plus tard." }, { status: 409 });
        }
      }
      break;
    }

    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      // customer.subscription.* est livré par Stripe comme un event à part
      // entière, sans aucune garantie d'ordre par rapport à
      // checkout.session.completed (même event différent, même paiement) --
      // s'il arrive en premier, stripe_customer_id n'est pas encore posé sur
      // le profil et l'update ne matche rien. Répondre autre chose que 200
      // déclenche le retry automatique de Stripe (jusqu'à 3 jours, avec
      // backoff) le temps que checkout.session.completed fasse son travail,
      // au lieu de perdre le vrai statut d'abonnement en silence -- même
      // correctif que celui déjà appliqué à invoice.paid pour la même
      // course, qui avait laissé des clients payants comptés "gratuits".
      const subscription = event.data.object as Stripe.Subscription;
      const { ok } = await syncSubscription(subscription);
      if (!ok) {
        return NextResponse.json({ error: "Profil pas encore lié, réessaie plus tard." }, { status: 409 });
      }
      // Résiliation tout juste programmée (25/10, Nathan) : message avec
      // compromis, questionnaire et nouveautés. Une seule fois par
      // abonnement, jamais bloquant ; rien si un autre abonnement le remplace
      // (passage à Stageio Auto).
      const before = (event.data as { previous_attributes?: Partial<Stripe.Subscription> }).previous_attributes;
      const justScheduled =
        event.type === "customer.subscription.updated" &&
        !!before &&
        ((subscription.cancel_at_period_end && before.cancel_at_period_end === false) || (!!subscription.cancel_at && "cancel_at" in before && !before.cancel_at));
      // Demande de remboursement dans le commentaire de résiliation (30/10) :
      // accusé de réception (« on traite ta demande ») à la place du message
      // de résiliation. Seulement quand le commentaire vient d'être écrit :
      // la fin de l'abonnement, plus tard, ne renvoie rien.
      const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
      const commentJustWritten = event.type === "customer.subscription.updated" && !!before && "cancellation_details" in before;
      const refundAsked = commentJustWritten && (await onRefundComment(createAdminClient(), customerId, subscription.cancellation_details?.comment));
      if (justScheduled && !refundAsked) {
        await onCancellationScheduled(customerId);
      }
      break;
    }

    case "invoice.paid": {
      const invoice = event.data.object as Stripe.Invoice;
      const customerId =
        typeof invoice.customer === "string" ? invoice.customer : invoice.customer?.id;
      if (customerId && invoice.amount_paid > 0) {
        const { credited, error } = await creditInvoicePayment(
          invoice.id,
          customerId,
          invoice.amount_paid,
        );
        if (error) {
          // Base indisponible (délai dépassé...) : 500 pour que Stripe
          // réessaie, au lieu d'un 200 qui perdait ce paiement pour le LTV.
          console.error("Stripe webhook: creditInvoicePayment failed", error, {
            customerId,
            invoiceId: invoice.id,
            amount: invoice.amount_paid,
          });
          return NextResponse.json({ error: "Base indisponible, réessaie plus tard." }, { status: 500 });
        } else if (!credited) {
          // Aucun profil ne correspond encore à ce stripe_customer_id --
          // arrive quand "invoice.paid" est livré avant "checkout.session.
          // completed" (Stripe ne garantit pas l'ordre). Répondre autre
          // chose que 200 déclenche le retry automatique de Stripe (jusqu'à
          // 3 jours, avec backoff) au lieu de perdre ce paiement en
          // silence -- voir la migration 20260913000000 pour le détail du
          // bug que ça corrige.
          console.error("Stripe webhook: creditInvoicePayment found no matching profile yet", {
            customerId,
            invoiceId: invoice.id,
            amount: invoice.amount_paid,
          });
          return NextResponse.json({ error: "Profil pas encore lié, réessaie plus tard." }, { status: 409 });
        } else {
          // N'appelé que si creditInvoicePayment a bien matché un profil --
          // hérite donc gratuitement de la protection contre la course
          // ci-dessus (jamais appelé avant que stripe_customer_id soit posé).
          const { error: commissionError } = await creditAffiliateCommission(invoice, customerId);
          if (commissionError) {
            console.error("Stripe webhook: creditAffiliateCommission failed", commissionError, {
              customerId,
              invoiceId: invoice.id,
            });
          }
        }
      }
      break;
    }

    default:
      break;
  }

  return NextResponse.json({ received: true });
}
