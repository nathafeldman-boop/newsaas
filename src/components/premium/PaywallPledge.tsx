"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MonthImage } from "@/components/premium/PaywallBlocks";
import { monthMoment } from "@/lib/premium/monthMoment";
import type { PublicTestimonial } from "@/lib/reviews/publicStats";
import { useWelcomeCountdown } from "@/components/premium/WelcomeCountdown";
import { priceIncreasePct, priceSheet, type LifetimeOffer, type PriceSheet } from "@/lib/pricing/plans";

// Avant le paywall, à chaque arrivée (Nathan, 22/10) : combien de
// personnes nous ont fait confiance (vrai chiffre), puis le chrono du prix de
// bienvenue expliqué avec les vrais prix, tant que ce prix est ouvert.
// L'engagement signé à l'empreinte est passé à la fin de l'onboarding le
// 28/10 (Nathan), voir components/pledge/PledgeSign.tsx. Écran « garantie »
// retiré le 9/12 (plus de garantie de remboursement).
type Phase = "trust" | "moment" | "countdown" | "done";

// « 7,99 € » -> 7.99
function euros(price: string): number {
  return Number(price.replace(/[^0-9,]/g, "").replace(",", "."));
}

function increase(from: string, to: string): string {
  return `+${Math.round((euros(to) / euros(from) - 1) * 100)} %`;
}

// « Plus de 3 200 » : arrondi vers le bas, pour que « plus de » reste vrai.
function trustFloor(count: number): number {
  const step = count >= 1000 ? 100 : 10;
  return Math.floor(count / step) * step;
}

function CountUp({ target }: { target: number }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1200);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return <>{value.toLocaleString("fr-FR")}</>;
}

export function PaywallPledge({
  trustCount,
  welcomeEndsAt = null,
  welcomeActive = false,
  lifetimeOffer = null,
  prices = priceSheet(),
  reviews = [],
}: {
  trustCount: number;
  welcomeEndsAt?: number | null;
  welcomeActive?: boolean;
  // Prix spécial de l'accès à vie (offre 48 h du compte, ou promo) : lu côté serveur.
  lifetimeOffer?: LifetimeOffer | null;
  // Prix du compte (lus côté serveur, voir priceSheet).
  prices?: PriceSheet;
  // Vrais avis (messages reçus, avis 5 étoiles approuvés), montrés avec le chiffre.
  reviews?: PublicTestimonial[];
}) {
  const showTrust = trustCount >= 100;
  const trustTarget = trustFloor(trustCount);
  const [phase, setPhase] = useState<Phase>(showTrust ? "trust" : "moment");
  // « Début décembre : c'est le moment où les entreprises recrutent » (27/11), change chaque mois.
  const [moment] = useState(() => monthMoment(new Date()));
  const welcome = useWelcomeCountdown(welcomeEndsAt, welcomeActive);
  const lifetimeNow = lifetimeOffer ? lifetimeOffer.price : prices.lifetime.welcome;
  const flash = lifetimeOffer?.kind === "flash";

  // Bloque le défilement du paywall en dessous tant que l'écran est affiché.
  useEffect(() => {
    if (phase === "done") return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [phase]);

  // 9/12 : plus d'avance automatique, l'écran porte maintenant des avis à lire.

  return (
    <AnimatePresence>
      {phase !== "done" && (
        <motion.div
          key="pledge"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.35 } }}
          role="dialog"
          aria-modal="true"
          aria-label="Avant ton offre"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 80,
            overflowY: "auto",
            background: "linear-gradient(180deg,#f7fbfa 0%,var(--color-bg) 45%,#e2f0ee 100%)",
            display: "flex",
            padding: "24px 16px",
          }}
        >
          <AnimatePresence mode="wait">
            {phase === "trust" ? (
              <motion.div
                key="trust"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="flex w-full flex-col items-center text-center"
                style={{ maxWidth: 380, margin: "auto" }}
              >
                <p style={{ fontSize: 15, fontWeight: 600, margin: 0, color: "color-mix(in srgb, var(--color-text) 65%, transparent)" }}>
                  On accompagne actuellement plus de
                </p>
                <p style={{ fontFamily: "var(--font-heading)", fontSize: 56, fontWeight: 800, lineHeight: 1.05, margin: "2px 0 0", color: "var(--color-accent-700)", fontVariantNumeric: "tabular-nums" }}>
                  <CountUp target={trustTarget} />
                </p>
                <p style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.3, margin: "8px 0 0" }}>
                  personnes à trouver leur alternance, leur stage ou leur emploi.
                </p>
                {reviews.length > 0 && (
                  <div className="flex w-full flex-col gap-2" style={{ marginTop: 20, textAlign: "left" }}>
                    {reviews.slice(0, 4).map((r, i) => (
                      <figure key={i} className="card" style={{ margin: 0, padding: "11px 14px" }}>
                        <div aria-label={`${r.rating} sur 5`} style={{ color: "var(--color-accent-700)", fontSize: 12.5, letterSpacing: 1 }}>
                          {"★".repeat(r.rating)}
                        </div>
                        <blockquote style={{ margin: "3px 0 0", fontSize: 14, lineHeight: 1.45 }}>« {r.quote} »</blockquote>
                        <figcaption style={{ marginTop: 4, fontSize: 12, fontWeight: 700, color: "color-mix(in srgb, var(--color-text) 60%, transparent)" }}>{r.author}</figcaption>
                      </figure>
                    ))}
                  </div>
                )}
                <button type="button" className="btn btn-primary" onClick={() => setPhase("moment")} style={{ marginTop: 22, height: 50, borderRadius: 999, padding: "0 28px", fontWeight: 700 }}>
                  Continuer →
                </button>
              </motion.div>
            ) : phase === "moment" ? (
              <motion.div
                key="moment"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="flex w-full flex-col items-center text-center"
                style={{ maxWidth: 380, margin: "auto" }}
              >
                <MonthImage label={moment.label} month={moment.month} />
                <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", margin: "24px 0 0", color: "var(--color-accent-700)" }}>
                  {moment.label}, maintenant
                </p>
                <h1 style={{ fontSize: 27, fontWeight: 800, lineHeight: 1.18, margin: "8px 0 0" }}>
                  C&apos;est le moment où les entreprises recrutent.
                </h1>
                <p style={{ fontSize: 14.5, lineHeight: 1.5, margin: "10px 0 0", color: "color-mix(in srgb, var(--color-text) 70%, transparent)" }}>{moment.why}</p>
                <button type="button" className="btn btn-primary" onClick={() => setPhase(welcome.active ? "countdown" : "done")} style={{ marginTop: 24, height: 50, borderRadius: 999, padding: "0 28px", fontWeight: 700 }}>
                  Je postule maintenant →
                </button>
              </motion.div>
            ) : phase === "countdown" ? (
              <motion.div
                key="countdown"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -16 }}
                className="flex w-full flex-col items-center text-center"
                style={{ maxWidth: 400, margin: "auto" }}
              >
                <p style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", margin: 0, color: "var(--color-accent-700)" }}>
                  {flash ? "⏳ Ton offre de l'email, rien que pour toi" : "⏳ Ton prix de bienvenue"}
                </p>
                <h1 style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.15, margin: "8px 0 0" }}>
                  Il te reste{" "}
                  <span style={{ color: "var(--color-accent-700)", fontVariantNumeric: "tabular-nums" }}>{welcome.remaining ?? (flash ? "20:00" : "10:00")}</span>
                </h1>
                <p style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.45, margin: "8px 0 0", color: "color-mix(in srgb, var(--color-text) 70%, transparent)" }}>
                  {flash ? "pour profiter de ton offre" : "pour payer le prix de bienvenue"}. Après, c&apos;est <strong style={{ color: "#c2262b" }}>au moins {Math.min(priceIncreasePct(prices.monthly.welcome, prices.monthly.regular), priceIncreasePct(lifetimeNow, prices.lifetime.regular))} % plus cher</strong>.
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, width: "100%", marginTop: 20 }}>
                  <div
                    style={{
                      borderRadius: 20,
                      padding: "16px 12px",
                      background: "linear-gradient(140deg, var(--color-accent), var(--color-accent-2))",
                      color: "var(--color-bg)",
                      boxShadow: "0 14px 30px color-mix(in srgb, var(--color-accent) 32%, transparent)",
                    }}
                  >
                    <p style={{ margin: 0, fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em" }}>Maintenant</p>
                    <p style={{ margin: "10px 0 0", fontFamily: "var(--font-heading)", fontSize: 30, fontWeight: 800, lineHeight: 1 }}>
                      {prices.monthly.welcome}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, fontWeight: 700 }}>par mois</p>
                    <div style={{ height: 1, margin: "12px 6px", background: "color-mix(in srgb, var(--color-bg) 35%, transparent)" }} />
                    <p style={{ margin: 0, fontFamily: "var(--font-heading)", fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{prices.quarterly.welcome}</p>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, fontWeight: 700 }}>les 3 mois</p>
                    <div style={{ height: 1, margin: "12px 6px", background: "color-mix(in srgb, var(--color-bg) 35%, transparent)" }} />
                    <p style={{ margin: 0, fontFamily: "var(--font-heading)", fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{lifetimeNow}</p>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, fontWeight: 700 }}>à vie</p>
                  </div>
                  <div
                    style={{
                      borderRadius: 20,
                      padding: "16px 12px",
                      background: "var(--color-surface)",
                      border: "1.5px solid color-mix(in srgb, #e5484d 45%, transparent)",
                    }}
                  >
                    <p style={{ margin: 0, fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: "#c2262b" }}>
                      Ensuite
                    </p>
                    <p style={{ margin: "10px 0 0", fontFamily: "var(--font-heading)", fontSize: 30, fontWeight: 800, lineHeight: 1 }}>
                      {prices.monthly.regular}
                    </p>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, fontWeight: 700, color: "color-mix(in srgb, var(--color-text) 60%, transparent)" }}>
                      par mois · <span style={{ color: "#c2262b" }}>{increase(prices.monthly.welcome, prices.monthly.regular)}</span>
                    </p>
                    <div style={{ height: 1, margin: "12px 6px", background: "var(--color-divider)" }} />
                    <p style={{ margin: 0, fontFamily: "var(--font-heading)", fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{prices.quarterly.regular}</p>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, fontWeight: 700, color: "color-mix(in srgb, var(--color-text) 60%, transparent)" }}>
                      les 3 mois · <span style={{ color: "#c2262b" }}>{increase(prices.quarterly.welcome, prices.quarterly.regular)}</span>
                    </p>
                    <div style={{ height: 1, margin: "12px 6px", background: "var(--color-divider)" }} />
                    <p style={{ margin: 0, fontFamily: "var(--font-heading)", fontSize: 22, fontWeight: 800, lineHeight: 1 }}>{prices.lifetime.regular}</p>
                    <p style={{ margin: "2px 0 0", fontSize: 12.5, fontWeight: 700, color: "color-mix(in srgb, var(--color-text) 60%, transparent)" }}>
                      à vie · <span style={{ color: "#c2262b" }}>{increase(lifetimeNow, prices.lifetime.regular)}</span>
                    </p>
                  </div>
                </div>
                <p style={{ fontSize: 13, lineHeight: 1.5, margin: "16px 0 0", color: "color-mix(in srgb, var(--color-text) 62%, transparent)" }}>
                  Le chrono ne repart pas à zéro : quand il est fini, {flash ? "l'offre disparaît" : "le prix de bienvenue disparaît"}.
                </p>
                <button type="button" className="btn btn-primary" onClick={() => setPhase("done")} style={{ marginTop: 20, height: 50, borderRadius: 999, padding: "0 28px", fontWeight: 700 }}>
                  J&apos;en profite →
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
