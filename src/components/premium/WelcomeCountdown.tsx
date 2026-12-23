"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { EMAIL_OFFER, priceSheet, WELCOME_WINDOW_MS, type PriceSheet } from "@/lib/pricing/plans";

// Compte à rebours du prix de bienvenue (voir lib/pricing/plans.ts). La
// fin est fixée côté serveur : recharger la page ne rajoute pas de temps.
// Avant le montage, pas de secondes affichées (même rendu serveur/client).
export function useWelcomeCountdown(endsAt: number | null, initialActive: boolean) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    if (!endsAt) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [endsAt]);

  if (!endsAt) return { active: false, remaining: null as string | null, msLeft: null as number | null };
  if (now === null) return { active: initialActive, remaining: null as string | null, msLeft: null as number | null };
  const ms = endsAt - now;
  if (ms <= 0) return { active: false, remaining: null as string | null, msLeft: null as number | null };
  // Offre 48 h : heures:minutes:secondes ; prix de bienvenue : minutes:secondes.
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  const seconds = Math.floor((ms % 60_000) / 1000);
  const remaining = hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}` : `${minutes}:${String(seconds).padStart(2, "0")}`;
  return { active: true, remaining, msLeft: ms };
}

// Chiffre du chrono dans sa tuile : glisse à chaque changement.
function DigitTile({ char, narrow = false }: { char: string; narrow?: boolean }) {
  return (
    <span
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: narrow ? 23 : 28,
        height: 38,
        borderRadius: 9,
        overflow: "hidden",
        background: "linear-gradient(180deg, rgba(255,255,255,0.22), rgba(255,255,255,0.08))",
        border: "1px solid rgba(255,255,255,0.22)",
        boxShadow: "inset 0 -10px 18px rgba(0,0,0,0.12)",
      }}
    >
      <motion.span
        key={char}
        initial={{ y: -18, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        style={{ fontFamily: "var(--font-heading)", fontSize: narrow ? 20 : 23, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}
      >
        {char}
      </motion.span>
      <span aria-hidden style={{ position: "absolute", left: 0, right: 0, top: "50%", height: 1, background: "rgba(0,0,0,0.12)" }} />
    </span>
  );
}

// Chrono en haut du paywall (20/10, Nathan : « nettement plus gros,
// beaucoup plus visible » ; 22/10 : 10 min et plus stylé ; 28/10 : « un peu
// plus petit, moyen, bien visible sans prendre trop de place »). Libellé à
// gauche, tuiles de chiffres à droite, barre qui se vide, rouge dans les 2
// dernières minutes. Offre 48 h par email (28/10) : heures en plus, et son
// propre libellé.
export function WelcomePriceBanner({
  endsAt,
  initialActive,
  flash = false,
  prices = priceSheet(),
}: {
  endsAt: number | null;
  initialActive: boolean;
  flash?: boolean;
  prices?: PriceSheet;
}) {
  const { active, remaining, msLeft } = useWelcomeCountdown(endsAt, initialActive);
  if (!active) return null;
  const lastMinutes = msLeft !== null && msLeft < 2 * 60_000;
  const parts = remaining ? remaining.split(":").map((part) => part.padStart(2, "0")) : ["––", "––"];
  const withHours = parts.length === 3;
  // Offre de l'email (5/11) : 20 minutes.
  const windowMs = flash ? EMAIL_OFFER.windowMs : WELCOME_WINDOW_MS;
  const progress = msLeft !== null ? Math.max(0, Math.min(1, msLeft / windowMs)) : 1;
  const label = lastMinutes
    ? flash
      ? "Dernières minutes de ton offre"
      : "Dernières minutes du prix de bienvenue"
    : flash
      ? "Ton offre de l'email, rien que pour toi"
      : "Ton prix de bienvenue, encore";
  return (
    <motion.div
      className="animate-in"
      role="timer"
      aria-live="off"
      aria-label={`${flash ? "Ton offre de l'email" : "Prix de bienvenue"} : encore ${withHours ? `${parts[0]} h ` : ""}${parts[parts.length - 2]} min ${parts[parts.length - 1]} s`}
      animate={lastMinutes ? { scale: [1, 1.015, 1] } : { scale: 1 }}
      transition={lastMinutes ? { duration: 1.2, repeat: Infinity } : { duration: 0.2 }}
      style={{
        position: "relative",
        overflow: "hidden",
        textAlign: "center",
        color: "#fff",
        borderRadius: 18,
        padding: "11px 14px 12px",
        marginBottom: 14,
        background: lastMinutes
          ? "linear-gradient(135deg, #8f1d21, #e5484d)"
          : "linear-gradient(135deg, var(--color-accent-900), var(--color-accent-700) 55%, var(--color-accent))",
        boxShadow: `0 14px 32px color-mix(in srgb, ${lastMinutes ? "#e5484d" : "var(--color-accent)"} 38%, transparent)`,
      }}
    >
      <motion.span
        aria-hidden
        initial={{ x: "-120%" }}
        animate={{ x: "320%" }}
        transition={{ duration: 2.6, repeat: Infinity, repeatDelay: 1.4, ease: "easeInOut" }}
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          width: "35%",
          background: "linear-gradient(100deg, transparent, rgba(255,255,255,0.16), transparent)",
          pointerEvents: "none",
        }}
      />
      <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
        <p style={{ margin: 0, minWidth: 0, display: "flex", alignItems: "center", gap: 7, textAlign: "left", fontSize: 13, fontWeight: 800, lineHeight: 1.25 }}>
          <motion.span
            aria-hidden
            animate={{ opacity: [1, 0.25, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
            style={{ width: 7, height: 7, borderRadius: "50%", flexShrink: 0, background: lastMinutes ? "#fff" : "var(--color-accent-300)" }}
          />
          {label}
        </p>
        <div aria-hidden style={{ display: "flex", alignItems: "center", gap: withHours ? 3 : 4, flexShrink: 0 }}>
          {parts.map((part, i) => (
            <span key={i} style={{ display: "contents" }}>
              {i > 0 && (
                <motion.span
                  animate={{ opacity: [1, 0.3, 1] }}
                  transition={{ duration: 1, repeat: Infinity }}
                  style={{ fontFamily: "var(--font-heading)", fontSize: withHours ? 19 : 22, fontWeight: 800, margin: "0 1px" }}
                >
                  :
                </motion.span>
              )}
              {[...part].map((char, j) => (
                <DigitTile key={j} char={char} narrow={withHours} />
              ))}
            </span>
          ))}
        </div>
      </div>
      <div style={{ position: "relative", height: 4, borderRadius: 999, background: "rgba(255,255,255,0.2)", margin: "10px 0 0", overflow: "hidden" }}>
        <div
          style={{
            height: "100%",
            width: `${progress * 100}%`,
            borderRadius: 999,
            background: lastMinutes ? "#fff" : "linear-gradient(90deg, var(--color-accent-300), #fff)",
            transition: "width 1s linear",
          }}
        />
      </div>
      <p style={{ position: "relative", margin: "7px 0 0", fontSize: 12, fontWeight: 600, opacity: 0.92 }}>
        Ensuite : {prices.monthly.regular}/mois · {prices.quarterly.regular}/3 mois · {prices.lifetime.regular} à vie
      </p>
    </motion.div>
  );
}

/**
 * L'urgence de la page des prix (22/12, Nathan : « dès qu'ils arrivent, qu'ils
 * se disent que c'est une urgence », avec Noël). Un seul chrono, le vrai : à
 * zéro, le mois passe du prix de bienvenue au prix normal, et il ne repart pas.
 * `calm` (moins de 15 ans) : une simple ligne, sans pression à l'achat.
 */
export function UrgencyCard({
  endsAt,
  initialActive,
  flash = false,
  christmas,
  calm,
  prices,
}: {
  endsAt: number | null;
  initialActive: boolean;
  flash?: boolean;
  christmas: boolean;
  calm: boolean;
  prices: PriceSheet;
}) {
  const { active, remaining } = useWelcomeCountdown(endsAt, initialActive);
  if (!active) return null;
  const clock = <span style={{ fontVariantNumeric: "tabular-nums" }}>{remaining ?? "––:––"}</span>;
  if (calm) {
    return (
      <p role="timer" aria-live="off" style={{ margin: "12px 0 0", fontSize: 13.5, fontWeight: 700, color: "var(--color-accent-700)" }}>
        Prix de bienvenue : encore {clock}
      </p>
    );
  }
  const label = flash ? "Ton offre de l'email" : "Ton prix de bienvenue";
  // Noël (23/12, Nathan) : le prix des 10 minutes est un cadeau, ensuite c'est le prix d'après Noël (le prix normal).
  const gift = christmas && !flash;
  const welcomePrice = prices.monthly.welcome.replace(" ", "\u00a0");
  const regularPrice = prices.monthly.regular.replace(" ", "\u00a0");
  return (
    <div
      role="timer"
      aria-live="off"
      className="flex items-center justify-between gap-3"
      style={{ marginTop: 12, padding: "11px 14px", borderRadius: 16, background: "#b3261e", color: "#fff", boxShadow: "0 10px 22px rgba(179,38,30,0.22)" }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.25 }}>{gift ? `🎁 Notre cadeau de Noël : ${welcomePrice}` : `${label} s'arrête bientôt`}</div>
        <div style={{ marginTop: 2, fontSize: 12.5, fontWeight: 600, lineHeight: 1.35 }}>
          {gift ? "À zéro, tu passes au prix d'après Noël :" : `À zéro, le mois passe de ${welcomePrice} à`} {regularPrice}{gift ? "/mois" : ""}.
        </div>
      </div>
      <div style={{ flexShrink: 0, fontFamily: "var(--font-heading)", fontSize: 30, fontWeight: 800, lineHeight: 1 }}>{clock}</div>
    </div>
  );
}
