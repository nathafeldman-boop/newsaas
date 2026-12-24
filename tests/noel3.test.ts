import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
process.env.PAYMENT_LINK_SECRET ??= "cle-de-test";
import { NOEL3_STEPS, noel3BrakeOn, noel3Exclusion, noel3Offers, planNoel3Salve, renderNoel3Email, renderNoel3OffersEmail } from "../src/lib/campaigns/noel3";
import { NOEL3_ENDS_AT, NOEL3_OFFERS, NOEL3_PERCENT, noel3GoOffer } from "../src/lib/campaigns/noel3Offer";
import type { CampaignProfile } from "../src/lib/campaigns/relanceOffres";
import { goPlanOffer } from "../src/lib/premium/goOffer";
import { euroAmount } from "../src/lib/pricing/plans";
import { centsText, discountedCents } from "../src/lib/pricing/discount";

// Prix de l'email = calcul de Stripe.
for (const o of Object.values(NOEL3_OFFERS)) {
  const cents = Math.round(euroAmount(o.full) * 100);
  assert.equal(centsText(o.coupon ? discountedCents(cents, NOEL3_PERCENT) : cents), o.first);
}
// Carte de /paiement : le groupe B voit le prix de l'email, pas 15 €.
assert.equal(noel3GoOffer(goPlanOffer("monthly", { active: true, endsAt: Date.now() + 1000, flashEndsAt: null, legacy: false, group: "b" }), "monthly").price, "9,99 €");
assert.equal(noel3GoOffer(goPlanOffer("lifetime", null), "lifetime").price, "56 €");

// Salves (heures de Paris).
const at = (s: string) => Date.parse(s);
assert.deepEqual(planNoel3Salve(at("2026-12-24T06:50:00Z"), 0), { kind: "skipped", reason: "avant_debut" });
assert.deepEqual(planNoel3Salve(at("2026-12-24T07:00:00Z"), 0), { kind: "run", size: 80 });
assert.deepEqual(planNoel3Salve(at("2026-12-24T07:10:00Z"), 80), { kind: "skipped", reason: "deja_parti" });
assert.deepEqual(planNoel3Salve(at("2026-12-24T08:00:00Z"), 80), { kind: "run", size: 120 });
assert.deepEqual(planNoel3Salve(at("2026-12-24T11:00:00Z"), 0), { kind: "run", size: 300 });
assert.deepEqual(planNoel3Salve(at("2026-12-24T14:00:00Z"), 80), { kind: "skipped", reason: "hors_horaires" });
assert.deepEqual(planNoel3Salve(at("2026-12-25T09:00:00Z"), 80), { kind: "skipped", reason: "hors_horaires" });
assert.deepEqual(planNoel3Salve(at("2026-12-26T08:00:00Z"), 800), { kind: "skipped", reason: "deja_parti" });
assert.deepEqual(planNoel3Salve(at("2026-12-27T15:00:00Z"), 0), { kind: "skipped", reason: "terminee" });
assert.ok(NOEL3_STEPS.every(([, n], i) => i === 0 || n > NOEL3_STEPS[i - 1][1]));
assert.equal(new Date(NOEL3_ENDS_AT).toLocaleString("fr-FR", { timeZone: "Europe/Paris" }), "01/01/2027 00:00:00");
assert.equal(noel3BrakeOn(80, 2), false);
assert.equal(noel3BrakeOn(80, 3), true);
assert.equal(noel3BrakeOn(20, 5), false);

// Destinataires.
const now = at("2026-12-24T07:00:00Z");
const base = { id: "01000000-0000-4000-8000-000000000000", email: "a@b.fr", notify_new_offers: true, subscription_status: null, total_paid_cents: 0, search_completed_at: null, last_active_at: "2026-12-20T10:00:00Z", created_at: "2026-11-01T10:00:00Z" } as unknown as CampaignProfile;
const lists = { received: new Set<string>(), interested: new Set([base.id]) };
const why = (o: Partial<CampaignProfile>, l = lists) => noel3Exclusion({ ...base, ...o } as CampaignProfile, l, now);
assert.equal(why({}), null);
assert.equal(why({ subscription_status: "canceled", total_paid_cents: 999 } as never, { ...lists, interested: new Set() }), null, "ancien abonné");
assert.equal(why({ notify_new_offers: false } as never), "desabonne");
assert.equal(why({ subscription_status: "active" } as never), "premium");
assert.equal(why({ subscription_status: "past_due" } as never), "abonnement_en_cours_ou_impaye");
assert.equal(why({}, { ...lists, interested: new Set() }), "jamais_vu_les_prix");
assert.equal(why({}, { ...lists, received: new Set([base.id]) }), "deja_recu");
assert.equal(why({ last_active_at: "2026-09-01T10:00:00Z" } as never), "inactif_90_jours");

// Email : 3 boutons signés vers le bon paiement, prix d'après écrits, désabonnement, version texte.
const mail = renderNoel3Email(base, now);
for (const plan of ["monthly", "quarterly", "lifetime"]) assert.match(mail.html, new RegExp(`premium/go\\?plan=${plan}&amp;[^"]*auto=1&amp;u=[^"]*&amp;s=`));
for (const t of ["3 €", "9,99 €", "6 €", "20 €", "56 €", "/api/unsubscribe?u="]) assert.ok(mail.text.includes(t), t);
assert.ok(!mail.html.includes("70&nbsp;€") && mail.html.length < 100_000);
// La formule à vie n'annonce aucune remise ; le coupon ne sert qu'aux abonnements.
assert.equal(NOEL3_OFFERS.lifetime.coupon, false);
assert.ok(readFileSync("vercel.json", "utf8").includes("/api/cron/noel3"));
if (process.env.APERCU) writeFileSync(process.env.APERCU, mail.html);
// Version des 26 et 27/12 : vraies offres proches, une par entreprise, mêmes prix.
const someone = { ...base, full_name: "Inès Martin", city: "Lyon", looking_for: ["alternance"], sectors: [] } as unknown as CampaignProfile;
const offer = (id: string, company: string, location = "69 - LYON 03", contract_type = "alternance", created_at = "2026-12-22T10:00:00Z") => ({ id: `0${id}000000-0000-4000-8000-000000000000`, title: "Assistant marketing (H/F)", company, contract_type, sector: null, location, created_at }) as never;
const picked = noel3Offers({ offers: [offer("1", "Durand"), offer("2", "DURAND"), offer("3", "Martin"), offer("4", "Loin", "13 - MARSEILLE"), offer("5", "Cdi", undefined, "cdi"), offer("6", "Vieux", undefined, undefined, "2026-10-01T10:00:00Z"), offer("7", "Leroy")] }, someone, now)!;
assert.deepEqual(picked.map((o) => o.company.toLowerCase()).sort(), ["durand", "leroy", "martin"]);
assert.equal(noel3Offers({ offers: [offer("1", "Durand")] }, someone, now), null, "trop peu d'offres : email d'origine");
const mail2 = renderNoel3OffersEmail(someone, picked, now);
assert.equal(mail2.subject, "Inès, 3 offres vers Lyon");
for (const plan of ["monthly", "quarterly", "lifetime"]) assert.match(mail2.html, new RegExp(`premium/go\\?plan=${plan}&amp;`));
for (const t of ["3 €", "9,99 €", "6 €", "20 €", "56 €", "/api/unsubscribe?u=", "31 décembre"]) assert.ok(mail2.text.includes(t), t);
if (process.env.APERCU2) writeFileSync(process.env.APERCU2, mail2.html);
console.log("noel3 : OK");
