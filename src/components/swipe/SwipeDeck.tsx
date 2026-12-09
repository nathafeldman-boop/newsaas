"use client";

import { SwipeTutorial, type TutoStep } from "@/components/swipe/SwipeTutorial";
import { TUTO_DONE_COOKIE } from "@/lib/onboarding/tuto";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
  animate,
} from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { logButtonClick } from "@/lib/analytics/logButtonClick";
import { PremiumCtaLink } from "@/components/premium/PremiumCtaLink";
import { OfferCardContent } from "@/components/swipe/OfferCard";
import { FreshOffersInbox, type FreshInboxItem } from "@/components/swipe/FreshOffersInbox";
import { LikeChoiceSheet } from "@/components/swipe/LikeChoiceSheet";
import { AutoUpsellSheet } from "@/components/swipe/AutoUpsellSheet";
import { useApplyOnLike, type AutoApplySetup } from "@/components/swipe/ApplyOnLike";
import { markAutoUpsellShown, readLikeAction, saveLikeAction, shouldShowAutoUpsell, type LikeAction } from "@/lib/swipe/likePreference";
import { Icon } from "@/components/ui/Icon";
import { PassReasonBar } from "@/components/swipe/PassReasonBar";
import { widenSearchToFranceAction } from "@/app/(app)/swipe/actions";
import { cardsToDrop, type OfferTags, type PassReason } from "@/lib/matching/passReasons";
import { PINNED_OFFER_COOKIE, PINNED_OFFER_MAX_AGE } from "@/lib/offers/pinnedOffer";
import { cn } from "@/lib/utils";
import { useDemo } from "@/lib/demo/demoMode";
import type { ContractType, Offer, SwipeDirection } from "@/types/database";
import { ALL_CONTRACT_TYPES, CONTRACT_LABEL } from "@/lib/offers/contractLabels";

const SWIPE_THRESHOLD = 120;
const EXIT_DISTANCE = 600;
const CELEBRATION_THRESHOLD = 90;

export interface SwipeCardHandle {
  swipeOut: (direction: SwipeDirection) => void;
}

const SwipeCard = forwardRef<
  SwipeCardHandle,
  {
    offer: Offer;
    reasons?: string[];
    score?: number;
    isTop: boolean;
    isPremium: boolean;
    onExited: (direction: SwipeDirection) => void;
    // Déclenché quand un DRAG physique (pas un clic bouton) franchit le
    // seuil -- doit passer par le même chemin que les boutons (voir
    // handleSwipeIntent côté parent : enregistrement du swipe, célébration
    // de match). Sans ça, glisser une carte l'animait hors de l'écran sans
    // jamais appeler recordSwipe -- swipe perdu côté serveur, offre qui
    // réapparaît au chargement suivant. Bug réel trouvé à l'audit du
    // 2026-09-25.
    //
    // Retourne false quand l'action est refusée (like/candidature sans
    // Premium, voir hard paywall) : dans ce cas la carte n'est jamais
    // éjectée, seul le clic/drag est intercepté et redirigé vers /premium.
    onSwipeIntent: (direction: SwipeDirection) => boolean;
  }
>(function SwipeCard({ offer, reasons, score, isTop, isPremium, onExited, onSwipeIntent }, ref) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-18, 18]);
  const likeOpacity = useTransform(x, [20, 140], [0, 1]);
  const passOpacity = useTransform(x, [-140, -20], [1, 0]);

  function swipeOut(direction: SwipeDirection) {
    void animate(x, direction === "like" ? EXIT_DISTANCE : -EXIT_DISTANCE, {
      duration: 0.3,
      ease: "easeIn",
      onComplete: () => onExited(direction),
    });
  }

  useImperativeHandle(ref, () => ({ swipeOut }));

  return (
    <motion.div
      className="absolute inset-0"
      style={{ x, rotate }}
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={(_, info) => {
        if (info.offset.x > SWIPE_THRESHOLD) {
          const accepted = onSwipeIntent("like");
          if (!accepted) void animate(x, 0, { type: "spring", stiffness: 400, damping: 30 });
        } else if (info.offset.x < -SWIPE_THRESHOLD) {
          onSwipeIntent("pass");
        } else {
          void animate(x, 0, { type: "spring", stiffness: 400, damping: 30 });
        }
      }}
    >
      <div
        className="card elev-lg relative h-full w-full overflow-hidden"
        style={{ padding: 0, background: "var(--color-neutral-100)" }}
      >
        {isTop && (
          <>
            <motion.span
              style={{
                opacity: likeOpacity,
                position: "absolute",
                left: 20,
                top: 92,
                zIndex: 10,
                transform: "rotate(-12deg)",
                border: "3px solid var(--color-accent)",
                color: "var(--color-accent)",
                background: "var(--color-accent-100)",
                borderRadius: 10,
                padding: "2px 12px",
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: "0.04em",
                fontFamily: "var(--font-heading)",
                pointerEvents: "none",
              }}
            >
              LIKE
            </motion.span>
            <motion.span
              style={{
                opacity: passOpacity,
                position: "absolute",
                right: 20,
                top: 92,
                zIndex: 10,
                transform: "rotate(12deg)",
                border: "3px solid var(--color-neutral-500)",
                color: "var(--color-neutral-600)",
                background: "var(--color-neutral-100)",
                borderRadius: 10,
                padding: "2px 12px",
                fontSize: 20,
                fontWeight: 800,
                letterSpacing: "0.04em",
                fontFamily: "var(--font-heading)",
                pointerEvents: "none",
              }}
            >
              PASS
            </motion.span>
          </>
        )}
        <OfferCardContent offer={offer} reasons={reasons} score={score} isPremium={isPremium} />
      </div>
    </motion.div>
  );
});

function MatchModal({
  offer,
  score,
  onApply,
  onClose,
}: {
  offer: Offer | null;
  score: number;
  onApply: () => void;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {offer && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            background: "color-mix(in srgb, var(--color-neutral-900) 55%, transparent)",
            backdropFilter: "blur(6px)",
            WebkitBackdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <motion.div
            initial={{ scale: 0.85, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: "spring", stiffness: 340, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 360,
              background: "var(--color-neutral-100)",
              borderRadius: 28,
              padding: "28px 22px 20px",
              textAlign: "center",
              boxShadow: "var(--shadow-lg)",
            }}
          >
            <span
              aria-hidden
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 64,
                height: 64,
                borderRadius: 20,
                background: "linear-gradient(135deg, var(--color-accent), var(--color-accent-2))",
                fontSize: 30,
              }}
            >
              🎉
            </span>
            <p
              style={{
                margin: "16px 0 0",
                fontSize: 12,
                fontWeight: 800,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "var(--color-accent-700)",
              }}
            >
              {score}% de compatibilité
            </p>
            <h2 style={{ margin: "6px 0 0", fontSize: 27, fontWeight: 800, letterSpacing: "-0.03em" }}>
              Excellent match !
            </h2>
            <p
              style={{
                margin: "8px 0 0",
                fontSize: 14,
                lineHeight: 1.5,
                color: "color-mix(in srgb, var(--color-text) 68%, transparent)",
              }}
            >
              Ton profil colle presque parfaitement à <strong style={{ color: "var(--color-text)" }}>{offer.title}</strong>{" "}
              chez {offer.company}.
            </p>
            <button
              type="button"
              onClick={onApply}
              className="btn btn-gradient btn-block"
              style={{ marginTop: 20 }}
            >
              ✈️ Postuler maintenant
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                marginTop: 8,
                width: "100%",
                border: "none",
                background: "none",
                cursor: "pointer",
                padding: 10,
                fontSize: 14,
                fontWeight: 700,
                color: "color-mix(in srgb, var(--color-text) 60%, transparent)",
              }}
            >
              Continuer à swiper
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Prochaine ingestion d'offres : sync-adzuna tourne tous les jours à 4h UTC
// (voir vercel.json), la plus précoce des deux crons qui ajoutent des
// offres -- sert de base pour dire aux Premium à court d'offres quand en
// attendre de nouvelles, plutôt qu'un vague "reviens plus tard". Calculé en
// useEffect (jamais dans le render direct) pour éviter tout mismatch
// d'hydratation entre l'heure serveur et l'heure client.
function useNextOffersEta(): string | null {
  const [eta, setEta] = useState<string | null>(null);
  useEffect(() => {
    const now = new Date();
    const next = new Date(now);
    next.setUTCHours(4, 0, 0, 0);
    if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
    const hours = Math.max(1, Math.round((next.getTime() - now.getTime()) / 3_600_000));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEta(hours <= 1 ? "d'ici moins d'une heure" : `d'ici environ ${hours}h`);
  }, []);
  return eta;
}

// Essai gratuit (28/09, décision finale de Nathan après être revenu deux
// fois dans la même journée sur "paywall à chaque swipe") : 3 swipes au
// total, jamais renouvelés -- pas 3/jour ni 3/semaine. "like" reste lui
// TOUJOURS réservé Premium, quota ou pas (inchangé depuis le 26/09) : les 3
// swipes gratuits ne concernent que le "pass" (navigation).
const FREE_SWIPE_LIMIT = 3;

function SwipeDeckInner({
  offers,
  scores,
  reasons,
  userId,
  initialTotalSwipes,
  isPremium,
  isAuto,
  autoOfferAvailable,
  autoApplySetup,
  onStackChange,
  onSwipesUsedChange,
  onSiteOnly = false,
  onSiteCity = null,
  tags = {},
  tutorial = false,
}: {
  offers: Offer[];
  scores: Record<string, number>;
  reasons: Record<string, string[]>;
  tags?: Record<string, OfferTags>;
  userId: string;
  initialTotalSwipes: number;
  /** Premier passage sur le swipe : mini tuto (like offert, puis passer). */
  tutorial?: boolean;
  isPremium: boolean;
  isAuto: boolean;
  autoOfferAvailable: boolean;
  autoApplySetup?: AutoApplySetup;
  onStackChange?: (count: number) => void;
  onSwipesUsedChange?: (count: number) => void;
  onSiteOnly?: boolean;
  onSiteCity?: string | null;
}) {
  const demo = useDemo();
  const router = useRouter();
  const [widening, setWidening] = useState(false);
  // Formule Auto (24/10) : au premier like, on demande si un like envoie la
  // candidature ou met juste en favori ; ensuite le réglage s'applique. Un
  // compte Premium sans Auto voit la proposition une fois par jour au plus.
  const [likeChoiceOffer, setLikeChoiceOffer] = useState<Offer | null>(null);
  const [upsellOffer, setUpsellOffer] = useState<Offer | null>(null);
  const { applyOnLike, ui: applyUi } = useApplyOnLike(autoApplySetup, userId);
  const [stack, setStack] = useState(offers);
  const [swipesUsed, setSwipesUsed] = useState(initialTotalSwipes);
  // Tuto du 21/11 : like offert (même sans Premium), l'offre file dans les
  // favoris (+1), puis « passer », puis retour à la normale.
  const [tuto, setTuto] = useState<TutoStep | null>(tutorial && offers.length >= 2 ? "like" : null);
  const [flyTitle, setFlyTitle] = useState<string | null>(null);
  useEffect(() => {
    if (tuto === "like") void logButtonClick(userId, "swipe_tuto", { step: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function finishTuto() {
    setTuto(null);
    try {
      localStorage.setItem(`stageio_tuto_${userId}`, "1");
    } catch {}
    void logButtonClick(userId, "swipe_tuto", { step: "done" });
    // 9/12 (Nathan) : sans Premium, la fin du tuto mène aux avis puis au paywall.
    if (!isPremium) {
      document.cookie = `${TUTO_DONE_COOKIE}=1; path=/; max-age=31536000; samesite=lax`;
      window.location.href = "/premium?source=after_tuto";
    }
  }

  useEffect(() => {
    onSwipesUsedChange?.(swipesUsed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swipesUsed]);
  // Offre à l'origine du modal de célébration (≥ CELEBRATION_THRESHOLD) --
  // on garde l'offre entière (pas juste un booléen) pour pouvoir afficher
  // son titre/entreprise et proposer "Postuler maintenant" directement
  // depuis le modal, comme le fait le prototype de design.
  const [celebratingOffer, setCelebratingOffer] = useState<Offer | null>(null);
  const topCardRef = useRef<SwipeCardHandle>(null);

  const visible = stack.slice(0, 3);
  const eta = useNextOffersEta();

  // « Pas pour toi ? » après un « passer » (25/10) : la raison retire tout de
  // suite les cartes du même genre et sert aux paquets suivants.
  const [passPrompt, setPassPrompt] = useState<{ offer: Offer; key: string } | null>(null);
  const [passAck, setPassAck] = useState<string | null>(null);
  const closePassBar = useCallback(() => {
    setPassPrompt(null);
    setPassAck(null);
  }, []);

  function handlePassReason(reason: PassReason) {
    const passed = passPrompt?.offer;
    const passedTags = passed ? tags[passed.id] : undefined;
    if (!passed || !passedTags) return;
    const drop = cardsToDrop(
      stack.filter((o) => o.id !== passed.id),
      passedTags,
      reason,
      (o) => tags[o.id],
    );
    if (drop.size > 0) setStack((prev) => prev.filter((o) => !drop.has(o.id)));
    void createClient()
      .from("user_events")
      .insert({
        user_id: userId,
        event_type: "pass_reason",
        metadata: {
          offerId: passed.id,
          reason,
          metier: passedTags.metier,
          contract: passedTags.contract,
          formations: passedTags.formations,
          near: passedTags.near,
          targetJob: passedTags.targetJob,
          removed: drop.size,
        },
      })
      .then(({ error }) => {
        if (error) console.error("pass_reason event failed", error);
      });
    setPassPrompt(null);
    setPassAck(drop.size > 0 ? `Compris : ${drop.size} offre${drop.size > 1 ? "s" : ""} du même genre retirée${drop.size > 1 ? "s" : ""}` : "Compris, on en tient compte");
  }

  // Remonté au parent (voir SwipeDeck) pour afficher un compteur qui
  // décroît vraiment à chaque swipe, juste au-dessus des cartes -- ce
  // composant est remonté (key={contractFilter}) à chaque changement de
  // filtre, donc cet effet retransmet aussi la bonne valeur de départ dès
  // le montage sur le nouveau filtre.
  useEffect(() => {
    onStackChange?.(stack.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stack.length]);

  async function recordSwipe(offer: Offer, direction: SwipeDirection) {
    const supabase = createClient();
    const { error } = await supabase
      .from("swipes")
      .upsert(
        // created_at explicite : un "pass" recyclé (voir RECYCLE_PASS_AFTER_
        // DAYS dans swipe/page.tsx) qui se fait re-passer doit relancer son
        // propre délai avant de pouvoir réapparaître -- sans ça, l'upsert
        // Postgres ne touche jamais created_at sur un conflit (colonne
        // absente du payload par défaut) et l'offre resterait éligible à
        // ressortir à chaque chargement au lieu d'attendre à nouveau le délai.
        { user_id: userId, offer_id: offer.id, direction, created_at: new Date().toISOString() },
        { onConflict: "user_id,offer_id" },
      );
    if (error) {
      // La carte est déjà retirée de l'écran de façon optimiste (voir
      // topCardRef.current?.swipeOut ci-dessous) avant même que cette
      // requête ne reparte -- sans ce log, un swipe qui échoue disparaît
      // silencieusement (aucune trace ni côté utilisateur ni côté serveur).
      console.error("recordSwipe failed", error, { offerId: offer.id, direction });
    }
  }

  // Hard paywall + essai gratuit (28/09, décision finale de Nathan -- voir
  // FREE_SWIPE_LIMIT) : "like" reste TOUJOURS réservé Premium (inchangé
  // depuis le 26/09, jamais compté dans le quota puisqu'il est de toute
  // façon bloqué avant). "pass" (navigation) est libre pour les
  // FREE_SWIPE_LIMIT premiers swipes au total, puis bloqué comme le reste.
  // Dans les deux cas, on n'enregistre jamais le swipe et on renvoie tout de
  // suite vers /premium plutôt que de laisser la carte sortir de l'écran
  // (voir SwipeCard : la carte revient au centre quand ceci renvoie false).
  // Miroir du trigger SQL enforce_swipe_quota (voir supabase/migrations) qui
  // referait le même refus si jamais ce check client était contourné.
  function handleSwipeIntent(direction: SwipeDirection): boolean {
    const offer = stack[0];
    if (!offer) return false;

    // Mode démo (admin, tournage TikTok) : la carte part, et un like ouvre
    // l'écran de candidature de démo. Rien n'est enregistré ni envoyé.
    if (demo) {
      topCardRef.current?.swipeOut(direction);
      setPassAck(null);
      setPassPrompt(null);
      if (direction === "like") window.setTimeout(() => demo.onApply(offer), 450);
      return true;
    }

    // Like offert du tuto : enregistré (règle en base : un seul pour un compte gratuit).
    if (tuto === "like" && direction === "like") {
      void recordSwipe(offer, "like");
      topCardRef.current?.swipeOut("like");
      setFlyTitle(offer.title);
      setTuto("fly");
      void logButtonClick(userId, "swipe_tuto", { step: "like", offerId: offer.id });
      return true;
    }
    if (tuto === "like" || tuto === "fly" || tuto === "done") return false;
    if (tuto === "pass" && direction === "pass") {
      void recordSwipe(offer, "pass");
      setSwipesUsed((n) => n + 1);
      topCardRef.current?.swipeOut("pass");
      setTuto("done");
      void logButtonClick(userId, "swipe_tuto", { step: "pass", offerId: offer.id });
      return true;
    }
    if (tuto === "pass") return false;

    if (!isPremium) {
      if (direction === "like") {
        void logButtonClick(userId, "premium_cta", { source: "swipe_like", offerId: offer.id });
        // 19/11 : l'offre likée revient en première carte après le paiement
        // (même cookie que le retour sur une fiche publique, lib/offers/pinnedOffer.ts).
        document.cookie = `${PINNED_OFFER_COOKIE}=${offer.id}; path=/; max-age=${PINNED_OFFER_MAX_AGE}; samesite=lax`;
        router.push("/premium?source=swipe_like");
        return false;
      }
      if (swipesUsed >= FREE_SWIPE_LIMIT) {
        void logButtonClick(userId, "premium_cta", { source: "swipe_limit", offerId: offer.id });
        router.push("/premium?source=swipe_limit");
        return false;
      }
    }

    void recordSwipe(offer, direction);
    setSwipesUsed((n) => n + 1);
    topCardRef.current?.swipeOut(direction);
    setPassAck(null);
    setPassPrompt(direction === "pass" && tags[offer.id] ? { offer, key: `${offer.id}-${Date.now()}` } : null);

    if (direction === "like" && isAuto) {
      const likeAction = readLikeAction();
      if (likeAction === "candidature") {
        void logButtonClick(userId, "like_apply", { mode: "auto" });
        applyOnLike(offer);
        return true;
      }
      if (likeAction === null) {
        setLikeChoiceOffer(offer);
        return true;
      }
    }
    if (direction === "like" && !isAuto && autoOfferAvailable) {
      const today = new Date().toISOString().slice(0, 10);
      if (shouldShowAutoUpsell(today)) {
        markAutoUpsellShown(today);
        void logButtonClick(userId, "auto_upsell_shown", { offerId: offer.id });
        setUpsellOffer(offer);
        return true;
      }
    }
    if (direction === "like" && (scores[offer.id] ?? 0) >= CELEBRATION_THRESHOLD) {
      setCelebratingOffer(offer);
    }
    return true;
  }

  function handleLikeChoice(action: LikeAction, remember: boolean) {
    const offer = likeChoiceOffer;
    setLikeChoiceOffer(null);
    if (remember) saveLikeAction(action);
    if (!offer) return;
    void logButtonClick(userId, "like_choice", { action, remember });
    if (action === "candidature") {
      applyOnLike(offer);
    } else if ((scores[offer.id] ?? 0) >= CELEBRATION_THRESHOLD) {
      setCelebratingOffer(offer);
    }
  }

  // Bouton "postuler" du milieu (voir design mobile) : réservé aux Premium
  // au même titre que "like" -- candidater n'est plus gratuit (voir hard
  // paywall). Pour un compte gratuit, renvoie directement vers /premium sans
  // toucher à la carte ni enregistrer quoi que ce soit.
  function handleApplyIntent() {
    if (demo && stack[0]) {
      demo.onApply(stack[0]);
      return;
    }
    if (!isPremium) {
      void logButtonClick(userId, "premium_cta", { source: "swipe_apply", offerId: stack[0]?.id });
      router.push("/premium?source=swipe_apply");
      return;
    }
    const offer = stack[0];
    if (!offer) return;
    void recordSwipe(offer, "like");
    setSwipesUsed((n) => n + 1);
    router.push(`/candidature/${offer.id}`);
  }

  function handleExited(offerId: string) {
    setStack((prev) => prev.filter((o) => o.id !== offerId));
  }

  // Deck épuisé : plus rien à parcourir pour l'instant. Sous hard paywall,
  // un compte gratuit peut arriver ici aussi (la navigation n'est plus
  // plafonnée) -- même écran pour tout le monde, seul le CTA change : un
  // Premium est renvoyé s'entraîner à l'entretien, un compte gratuit vers
  // /premium (il n'a encore rien pu liker/candidater tant qu'il ne l'a pas
  // pris).
  if (visible.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center px-6 py-20">
        {applyUi}
        <p className="text-4xl">🎉</p>
        <h2 style={{ fontSize: 22, marginTop: 16 }}>Tu as vu toutes les offres du moment</h2>
        <p style={{ marginTop: 8, color: "color-mix(in srgb, var(--color-text) 70%, transparent)" }}>
          {eta ? `De nouvelles offres arrivent ${eta}.` : "On en ajoute régulièrement."}
        </p>
        {isPremium && onSiteOnly && (
          <>
            <p style={{ marginTop: 6, maxWidth: "34ch", fontSize: 13, color: "color-mix(in srgb, var(--color-text) 60%, transparent)" }}>
              Tu as choisi « Sur place uniquement » : on ne te montre que les offres{onSiteCity ? ` près de ${onSiteCity}` : " près de chez toi"}.
            </p>
            <button
              type="button"
              className="btn btn-gradient mt-5"
              disabled={widening}
              onClick={() => {
                setWidening(true);
                void logButtonClick(userId, "widen_to_france_cta", { source: "swipe_empty_deck" });
                void widenSearchToFranceAction().then((result) => {
                  if (result.ok) router.refresh();
                  else setWidening(false);
                });
              }}
            >
              {widening ? "Un instant…" : "Voir aussi les offres partout en France"}
            </button>
          </>
        )}
        {isPremium ? (
          <>
            <p style={{ marginTop: onSiteOnly ? 22 : 6, fontSize: 13, color: "color-mix(in srgb, var(--color-text) 60%, transparent)" }}>
              En attendant, entraîne-toi pour ton prochain entretien.
            </p>
            <Link
              href="/dashboard"
              className={onSiteOnly ? "mt-3 text-sm font-semibold underline underline-offset-4" : "btn btn-gradient mt-6"}
              onClick={() => void logButtonClick(userId, "interview_practice_cta", { source: "swipe_empty_deck" })}
            >
              🎤 M&apos;entraîner à l&apos;entretien
            </Link>
            {/* Paquet d'abonné sans écoles ni autres métiers lointains (31/10) : il peut finir plus tôt. */}
            {!onSiteOnly && (
              <Link
                href="/profil"
                className="mt-4 text-sm font-semibold underline underline-offset-4"
                onClick={() => void logButtonClick(userId, "widen_search_cta", { source: "swipe_empty_deck" })}
              >
                Élargir ma recherche (métier, ville, mobilité)
              </Link>
            )}
          </>
        ) : (
          <>
            <p style={{ marginTop: 6, maxWidth: "34ch", fontSize: 13, color: "color-mix(in srgb, var(--color-text) 60%, transparent)" }}>
              Passe Premium pour liker, candidater et générer tes lettres de motivation à volonté.
            </p>
            <PremiumCtaLink userId={userId} source="swipe_empty_deck" className="btn btn-gradient mt-6">
              Passer Premium
            </PremiumCtaLink>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col items-center">
      <SwipeTutorial
        step={tuto}
        flyTitle={flyTitle}
        onLike={() => handleSwipeIntent("like")}
        onPass={() => handleSwipeIntent("pass")}
        onFlown={() => setTuto("pass")}
        onDone={finishTuto}
      />
      <div className="relative h-[clamp(360px,66dvh,520px)] w-full max-w-sm">
        <MatchModal
          offer={celebratingOffer}
          score={celebratingOffer ? (scores[celebratingOffer.id] ?? 0) : 0}
          onApply={() => {
            if (!celebratingOffer) return;
            router.push(`/candidature/${celebratingOffer.id}`);
          }}
          onClose={() => setCelebratingOffer(null)}
        />
        <LikeChoiceSheet offer={likeChoiceOffer} onChoose={handleLikeChoice} />
        <AutoUpsellSheet
          offer={upsellOffer}
          onClose={() => setUpsellOffer(null)}
          onDiscover={() => void logButtonClick(userId, "premium_cta", { source: "auto_upsell", offerId: upsellOffer?.id })}
        />
        {applyUi}
        <PassReasonBar
          promptKey={passPrompt?.key ?? null}
          tags={passPrompt ? (tags[passPrompt.offer.id] ?? null) : null}
          ack={passAck}
          showContract={new Set(offers.map((o) => o.contract_type)).size > 1}
          onPick={handlePassReason}
          onClose={closePassBar}
        />
        {visible
          .slice()
          .reverse()
          .map((offer, i) => {
            const indexFromTop = visible.length - 1 - i;
            const isTop = indexFromTop === 0;
            return (
              <motion.div
                key={offer.id}
                className="absolute inset-0"
                style={{ zIndex: 10 - indexFromTop }}
                animate={{
                  scale: 1 - indexFromTop * 0.04,
                  y: indexFromTop * 10,
                }}
              >
                <SwipeCard
                  ref={isTop ? topCardRef : undefined}
                  offer={offer}
                  reasons={reasons[offer.id]}
                  score={scores[offer.id]}
                  isTop={isTop}
                  isPremium={isPremium}
                  onExited={() => handleExited(offer.id)}
                  onSwipeIntent={handleSwipeIntent}
                />
              </motion.div>
            );
          })}
      </div>

      <div className="mt-7 flex items-center gap-5">
        <button
          type="button"
          onClick={() => handleSwipeIntent("pass")}
          aria-label="Passer"
          data-tuto="pass"
          className="btn btn-icon btn-secondary"
          style={{ width: 58, height: 58, borderRadius: "50%", fontSize: 22 }}
        >
          <Icon name="x" size={24} strokeWidth={2.4} />
        </button>
        <button
          type="button"
          onClick={handleApplyIntent}
          aria-label="Postuler"
          className="btn btn-icon"
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            fontSize: 18,
            border: "1px solid color-mix(in srgb, var(--color-accent-2) 35%, transparent)",
            background: "var(--color-accent-2-100)",
            color: "var(--color-accent-2-700)",
          }}
        >
          <Icon name="send" size={20} strokeWidth={2.1} />
        </button>
        <button
          type="button"
          onClick={() => handleSwipeIntent("like")}
          aria-label="Aimer"
          data-tuto="like"
          className="btn btn-icon"
          style={{
            width: 68,
            height: 68,
            borderRadius: "50%",
            fontSize: 28,
            border: "none",
            background: "linear-gradient(135deg, var(--color-accent), var(--color-accent-2))",
            color: "var(--color-bg)",
            boxShadow: "0 8px 20px color-mix(in srgb, var(--color-accent) 35%, transparent)",
          }}
        >
          <Icon name="heart" size={30} strokeWidth={2} filled />
        </button>
      </div>
    </div>
  );
}

export function SwipeDeck({
  offers,
  scores,
  reasons = {},
  tags = {},
  userId,
  totalSwipesEver = 0,
  isPremium = false,
  cityBanner = null,
  sectorLabel = null,
  applicationStreak = 0,
  freshInbox = [],
  isAuto = false,
  autoOfferAvailable = false,
  autoApplySetup,
  onSiteOnly = false,
  onSiteCity = null,
  tutorial = false,
}: {
  /** Premier passage sur le swipe (aucun swipe) : mini tuto. */
  tutorial?: boolean;
  offers: Offer[];
  scores: Record<string, number>;
  reasons?: Record<string, string[]>;
  tags?: Record<string, OfferTags>;
  userId: string;
  totalSwipesEver?: number;
  isPremium?: boolean;
  cityBanner?: string | null;
  sectorLabel?: string | null;
  applicationStreak?: number;
  freshInbox?: FreshInboxItem[];
  /** Formule Stageio Auto : le like envoie la candidature (100 par jour). */
  isAuto?: boolean;
  /** Formule Auto vendable (SQL passé, boîte configurée) : proposition au like. */
  autoOfferAvailable?: boolean;
  autoApplySetup?: AutoApplySetup;
  /** Abonné « Sur place uniquement » : l'écran de fin propose d'élargir à la France. */
  onSiteOnly?: boolean;
  onSiteCity?: string | null;
}) {
  const [contractFilter, setContractFilter] = useState<ContractType | "all">("all");
  // Compteur d'offres restantes DANS LE DECK EN COURS, affiché juste
  // au-dessus des cartes -- vit ici (pas dans SwipeDeckInner) : ce dernier
  // est remonté à chaque changement de filtre Stage/Alternance, donc son
  // propre state `stack` ne peut pas nourrir directement un texte qui doit
  // rester affiché en continu. Initialisé à la taille du deck non filtré :
  // la valeur exacte pour le filtre "all" par défaut, corrigée immédiatement
  // par le premier appel de `onStackChange` sinon (montage ou changement de
  // filtre).
  const [cardsLeft, setCardsLeft] = useState(offers.length);
  // Nombre de swipes déjà utilisés sur les FREE_SWIPE_LIMIT gratuits --
  // même raison de vivre ici plutôt que dans SwipeDeckInner que cardsLeft
  // ci-dessus (remonté à chaque changement de filtre).
  const [swipesUsed, setSwipesUsed] = useState(totalSwipesEver);
  const freeSwipesLeft = Math.max(0, FREE_SWIPE_LIMIT - swipesUsed);

  const filteredOffers =
    contractFilter === "all"
      ? offers
      : offers.filter((o) => o.contract_type === contractFilter);

  return (
    <div className="flex w-full flex-col items-center">
      <div className="w-full max-w-sm">
        {/* Le wordmark Stageio est déjà dans la barre latérale sur PC (AppShell) --
            répété ici seulement en mobile, où elle est masquée. */}
        <div className="flex items-center gap-1.5 sm:hidden">
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--color-accent)" }} />
          <span style={{ fontFamily: "var(--font-heading)", fontSize: 17, fontWeight: 800, letterSpacing: "-0.02em" }}>
            Stageio
          </span>
        </div>
        <div className="flex items-center justify-between" style={{ gap: 12, margin: "14px 0 4px" }}>
          <h1 style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.01em", margin: 0 }}>Tes opportunités du jour</h1>
          <FreshOffersInbox items={freshInbox} isPremium={isPremium} userId={userId} />
        </div>
        {cardsLeft > 0 && (
          <p
            className="flex items-center gap-1.5"
            style={{ margin: 0, fontSize: 13.5, color: "color-mix(in srgb, var(--color-text) 60%, transparent)" }}
          >
            <span aria-hidden style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--color-accent)" }} />
            {cardsLeft} offre{cardsLeft > 1 ? "s" : ""} restante{cardsLeft > 1 ? "s" : ""}
          </p>
        )}
      </div>

      {(!isPremium || sectorLabel || applicationStreak > 0) && (
        <div className="mt-4 mb-1 flex items-center gap-2">
          {!isPremium && (
            <PremiumCtaLink userId={userId} source="swipe_banner" className="tag tag-accent">
              {freeSwipesLeft > 0
                ? `🔓 ${freeSwipesLeft} swipe${freeSwipesLeft > 1 ? "s" : ""} gratuit${freeSwipesLeft > 1 ? "s" : ""} restant${freeSwipesLeft > 1 ? "s" : ""}`
                : "🔒 Essai gratuit terminé — passe Premium"}
            </PremiumCtaLink>
          )}
          {sectorLabel && <span className="tag tag-neutral">{sectorLabel}</span>}
          {applicationStreak > 0 && (
            <span
              className="tag tag-accent"
              style={{ fontVariantNumeric: "tabular-nums", display: "inline-flex", alignItems: "center", gap: 4 }}
            >
              <Icon name="flame" size={13} strokeWidth={2.1} /> {applicationStreak} j
            </span>
          )}
        </div>
      )}
      {applicationStreak > 0 && (
        <p
          style={{
            marginTop: 2,
            marginBottom: 4,
            fontSize: 12,
            textAlign: "center",
            maxWidth: "34ch",
            color: "color-mix(in srgb, var(--color-text) 60%, transparent)",
          }}
        >
          Série de {applicationStreak} jour{applicationStreak > 1 ? "s" : ""} avec une candidature —
          postule aujourd&apos;hui pour la faire durer.
        </p>
      )}
      {/* Un seul type de contrat dans le paquet (alternance seulement, 25/10) :
          le choix du type ne servirait à rien. */}
      {new Set(offers.map((o) => o.contract_type)).size > 1 && (
      <div className="seg mt-4 mb-5">
        {(["all", ...ALL_CONTRACT_TYPES.filter((t) => offers.some((o) => o.contract_type === t))] as const).map((type) => (
          <label
            key={type}
            className={cn("seg-opt", contractFilter === type && "is-active")}
          >
            <input
              type="radio"
              name="contract-filter"
              checked={contractFilter === type}
              onChange={() => setContractFilter(type)}
              style={{ position: "absolute", opacity: 0, width: 0, height: 0 }}
            />
            {type === "all" ? (new Set(offers.map((o) => o.contract_type)).size > 2 ? "Tout" : "Les deux") : CONTRACT_LABEL[type]}
          </label>
        ))}
      </div>
      )}
      {cityBanner && (
        <p
          style={{
            marginTop: -8,
            marginBottom: 16,
            fontSize: 12,
            textAlign: "center",
            maxWidth: "34ch",
            color: "color-mix(in srgb, var(--color-text) 60%, transparent)",
          }}
        >
          <Icon name="pin" size={13} strokeWidth={2.1} style={{ verticalAlign: "-2px", marginRight: 3 }} />
          {cityBanner}
        </p>
      )}
      <SwipeDeckInner
        key={contractFilter}
        offers={filteredOffers}
        scores={scores}
        reasons={reasons}
        tags={tags}
        userId={userId}
        initialTotalSwipes={swipesUsed}
        isPremium={isPremium}
        isAuto={isAuto}
        autoOfferAvailable={autoOfferAvailable}
        autoApplySetup={autoApplySetup}
        onSiteOnly={onSiteOnly}
        onSiteCity={onSiteCity}
        onStackChange={setCardsLeft}
        onSwipesUsedChange={setSwipesUsed}
        tutorial={tutorial && contractFilter === "all"}
      />
    </div>
  );
}
