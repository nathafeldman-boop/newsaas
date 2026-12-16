"use client";

import { useState } from "react";
import { logFunnelWhyAction, startFunnelCheckoutAction } from "@/app/onboarding/funnelActions";
import { eurosLabel, FUNNEL_PLANS, type FunnelPlanKey } from "@/lib/funnels/plans";

// Paywalls des funnels Stageia et Jowbly (test du 16/12). Mêmes formules et
// mêmes prix que les captures ; toutes les formules donnent le même Premium
// Stageio illimité (option 2 de Nathan). Le paiement passe par la page Stripe
// habituelle.

const FEATURES = ["Toutes les offres en clair : entreprise, analyse, description", "Ton CV et ta lettre de motivation prêts pour chaque offre", "Likes, favoris et candidatures illimités", "Le suivi de tes candidatures"];

function useCheckout() {
  const [busy, setBusy] = useState<string | null>(null);
  const go = async (plan: FunnelPlanKey) => {
    setBusy(plan);
    const { redirectTo } = await startFunnelCheckoutAction(plan);
    window.location.href = redirectTo;
  };
  return { busy, go };
}

const base = { fontFamily: "Inter, system-ui, sans-serif", minHeight: "100dvh", display: "flex", justifyContent: "center" } as const;

export function StageiaPaywall({ offers, trust }: { offers: number | null; trust: number }) {
  const { busy, go } = useCheckout();
  const [choice, setChoice] = useState<FunnelPlanKey>("sa_pro");
  const tiers: FunnelPlanKey[] = ["sa_essentiel", "sa_pro", "sa_max"];
  const plan = FUNNEL_PLANS[choice];
  return (
    <div style={{ ...base, background: "#f4f6fb", color: "#0b1020" }}>
      <div style={{ width: "100%", maxWidth: 480, padding: "16px 20px 32px" }}>
        <div style={{ background: "linear-gradient(90deg,#2e47a8,#1aa0e8)", color: "#fff", borderRadius: "28px 28px 0 0", padding: "18px 20px" }}>
          <div style={{ fontSize: 20, fontWeight: 800 }}>Ta meilleure offre t&apos;attend</div>
          <div style={{ opacity: 0.9 }}>{offers ? `${offers.toLocaleString("fr-FR")} offres faites pour toi` : "Des offres faites pour toi"}</div>
        </div>
        <div style={{ background: "#fff", borderRadius: "0 0 28px 28px", padding: "24px 20px" }}>
          <h1 style={{ fontSize: 40, lineHeight: 1.05, margin: "0 0 14px", fontWeight: 800 }}>
            Tu swipes.
            <br />
            <span style={{ color: "#3b8be0" }}>Stageio t&apos;aide à candidater.</span>
          </h1>
          <p style={{ color: "#5b6785", fontSize: 18, lineHeight: 1.5, margin: "0 0 22px" }}>Des offres faites pour toi, un CV et une lettre prêts pour chacune, des candidatures sans limite.</p>
          {tiers.map((k) => {
            const t = FUNNEL_PLANS[k];
            const on = choice === k;
            return (
              <button key={k} type="button" onClick={() => setChoice(k)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", textAlign: "left", background: on ? "#f1f5ff" : "#fff", border: `2px solid ${on ? "#3355b8" : "#dfe5f1"}`, borderRadius: 26, padding: "18px 20px", marginBottom: 14, cursor: "pointer" }}>
                <span>
                  <span style={{ fontSize: 22, fontWeight: 800 }}>{t.name}</span>
                  {k === "sa_pro" && <span style={{ marginLeft: 10, background: "#3355b8", color: "#fff", borderRadius: 999, padding: "4px 12px", fontSize: 14, fontWeight: 700 }}>Le plus choisi</span>}
                  <span style={{ display: "block", color: "#6b7691", fontSize: 16, marginTop: 4 }}>Premium Stageio, candidatures illimitées</span>
                </span>
                <span style={{ textAlign: "right", fontSize: 26, fontWeight: 800 }}>
                  {eurosLabel(t.cents)}
                  <span style={{ display: "block", fontSize: 14, fontWeight: 400, color: "#6b7691" }}>{t.period}</span>
                </span>
              </button>
            );
          })}
          <ul style={{ margin: "6px 0 18px", paddingLeft: 20, color: "#35405c", lineHeight: 1.7 }}>
            {FEATURES.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <button type="button" disabled={!!busy} onClick={() => void go(choice)} style={{ width: "100%", padding: "20px", borderRadius: 999, border: "none", background: "#3355b8", color: "#fff", fontSize: 22, fontWeight: 800, cursor: "pointer", opacity: busy ? 0.6 : 1 }}>
            {busy ? "Un instant..." : `Postuler maintenant → ${eurosLabel(plan.cents)}`}
          </button>
          <p style={{ textAlign: "center", color: "#6b7691", fontSize: 14, margin: "14px 0 0" }}>Sans engagement : tu résilies quand tu veux{trust > 0 ? ` · ${trust.toLocaleString("fr-FR")} personnes sur Stageio` : ""}.</p>
        </div>
      </div>
    </div>
  );
}

const JB_BG = "linear-gradient(135deg,#e9f7ef 0%,#cfe2ff 40%,#fbd5e8 100%)";

export function JowblyPaywall({ offersOnline }: { offersOnline: number | null }) {
  const { busy, go } = useCheckout();
  const [choice, setChoice] = useState<FunnelPlanKey>("jb_mensuel");
  const [modal, setModal] = useState<"none" | "saver" | "why">("none");
  const [why, setWhy] = useState<string | null>(null);
  const tiers: { key: FunnelPlanKey; badge?: string }[] = [{ key: "jb_semaine" }, { key: "jb_mensuel", badge: "-53 %" }, { key: "jb_trimestriel", badge: "-74 %" }];
  const plan = FUNNEL_PLANS[choice];
  const WHY = ["Trop cher pour ce que c'est", "Pas les moyens en ce moment", "Je veux d'abord voir si le CV est bien", "Pas maintenant", "Je veux juste voir les offres", "Je ne connais pas encore Stageio", "Autre chose"];
  return (
    <div style={{ ...base, background: JB_BG, color: "#14161c" }}>
      <div style={{ width: "100%", maxWidth: 480, padding: "14px 18px 30px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(255,255,255,.75)", borderRadius: 999, padding: "10px 18px", marginBottom: 18 }}>
          <b style={{ fontSize: 22 }}>Stageio Premium</b>
          <button type="button" onClick={() => setModal("saver")} aria-label="Fermer" style={{ background: "none", border: "none", fontSize: 22, color: "#8a90a0", cursor: "pointer" }}>✕</button>
        </div>
        <h1 style={{ fontSize: 34, lineHeight: 1.1, textAlign: "center", margin: "0 0 6px", fontWeight: 800 }}>Plus qu&apos;une étape pour postuler</h1>
        <p style={{ textAlign: "center", color: "#5d6372", fontSize: 18, margin: "0 0 10px" }}>Change de méthode, pas juste de site.</p>
        {offersOnline ? (
          <div style={{ textAlign: "center", marginBottom: 14 }}>
            <div style={{ fontSize: 54, fontWeight: 800, color: "#2e6bd6" }}>{offersOnline.toLocaleString("fr-FR")}</div>
            <div style={{ color: "#5d6372" }}>offres en ligne en ce moment</div>
          </div>
        ) : null}
        <div style={{ background: "rgba(255,255,255,.85)", borderRadius: 28, padding: "10px 20px", marginBottom: 20 }}>
          {FEATURES.map((f) => (
            <div key={f} style={{ display: "flex", gap: 14, alignItems: "center", padding: "14px 0", fontSize: 19, fontWeight: 700 }}>
              <span style={{ width: 34, height: 34, borderRadius: "50%", background: "#22a95a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>✓</span>
              {f}
            </div>
          ))}
        </div>
        {tiers.map(({ key, badge }) => {
          const t = FUNNEL_PLANS[key];
          const on = choice === key;
          return (
            <button key={key} type="button" onClick={() => setChoice(key)} style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", textAlign: "left", background: on ? "#e3f8ea" : "#fff", border: `2.5px solid ${on ? "#22a95a" : "transparent"}`, borderRadius: 999, padding: "18px 24px", marginBottom: 12, cursor: "pointer" }}>
              <span style={{ width: 34, height: 34, borderRadius: "50%", border: `2px solid ${on ? "#22a95a" : "#c9cfdd"}`, background: on ? "#22a95a" : "transparent", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>{on ? "✓" : ""}</span>
              <span style={{ flex: 1 }}>
                <b style={{ fontSize: 21 }}>{t.name}</b>
                {badge && <span style={{ marginLeft: 10, background: "#22a95a", color: "#fff", borderRadius: 999, padding: "3px 10px", fontSize: 13, fontWeight: 800 }}>{badge}</span>}
                <span style={{ display: "block", color: "#5d6372", fontSize: 16 }}>{t.billing}</span>
              </span>
              <span style={{ textAlign: "right" }}>
                <b style={{ fontSize: 24, color: on ? "#14914b" : "#14161c" }}>{eurosLabel(t.cents)}</b>
                <span style={{ display: "block", color: "#5d6372", fontSize: 14 }}>{t.period}</span>
              </span>
            </button>
          );
        })}
        <button type="button" disabled={!!busy} onClick={() => void go(choice)} style={{ width: "100%", padding: "20px", borderRadius: 999, border: "none", background: "linear-gradient(180deg,#3fdc78,#1fae55)", color: "#fff", fontSize: 24, fontWeight: 800, cursor: "pointer", marginTop: 6, opacity: busy ? 0.6 : 1 }}>
          {busy ? "Un instant..." : `Payer ${eurosLabel(plan.cents)}`}
        </button>
        <p style={{ textAlign: "center", color: "#5d6372", fontSize: 13, margin: "12px 0 0" }}>Sans engagement : tu résilies quand tu veux depuis ton compte Stageio.</p>

        {modal !== "none" && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(10,14,30,.55)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 50 }}>
            <div style={{ background: "#fff", width: "100%", maxWidth: 480, borderRadius: "34px 34px 0 0", padding: "28px 22px 30px", maxHeight: "90dvh", overflowY: "auto" }}>
              {modal === "saver" ? (
                <>
                  <h2 style={{ fontSize: 30, margin: "0 0 8px", textAlign: "center" }}>Saver, la petite formule</h2>
                  <p style={{ textAlign: "center", color: "#5d6372", fontSize: 18, margin: "0 0 18px" }}>Attends avant de partir : la même chose, au prix le plus bas.</p>
                  <div style={{ border: "2px solid #4b8df5", borderRadius: 26, padding: 20, marginBottom: 18 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><b style={{ fontSize: 30 }}>Saver</b><b style={{ fontSize: 30 }}>{eurosLabel(FUNNEL_PLANS.jb_saver.cents)}<span style={{ fontSize: 15, fontWeight: 400 }}> /mois</span></b></div>
                    <hr style={{ border: "none", borderTop: "1px solid #e5e8f0", margin: "14px 0" }} />
                    {FEATURES.map((f) => <div key={f} style={{ padding: "6px 0", fontSize: 17 }}>✓ {f}</div>)}
                  </div>
                  <button type="button" disabled={!!busy} onClick={() => void go("jb_saver")} style={{ width: "100%", padding: 18, borderRadius: 999, border: "none", background: "#4b8df5", color: "#fff", fontSize: 21, fontWeight: 800, cursor: "pointer" }}>Prendre Saver à {eurosLabel(FUNNEL_PLANS.jb_saver.cents)}</button>
                  <button type="button" onClick={() => setModal("why")} style={{ display: "block", margin: "16px auto 0", background: "none", border: "none", color: "#5d6372", fontSize: 16, cursor: "pointer" }}>Non merci</button>
                  <p style={{ textAlign: "center", color: "#8a90a0", fontSize: 13, margin: "14px 0 0" }}>Sans engagement, résiliable à tout moment.</p>
                </>
              ) : (
                <>
                  <h2 style={{ fontSize: 30, margin: "0 0 6px", textAlign: "center" }}>Qu&apos;est-ce qui te retient ?</h2>
                  <p style={{ textAlign: "center", color: "#5d6372", margin: "0 0 16px" }}>Une seule réponse, ça nous aide à faire mieux.</p>
                  {WHY.map((w) => (
                    <button key={w} type="button" onClick={() => { setWhy(w); void logFunnelWhyAction(w).finally(() => { window.location.href = "/swipe"; }); }} style={{ display: "flex", justifyContent: "space-between", width: "100%", padding: "16px 4px", background: "none", border: "none", borderBottom: "1px solid #e5e8f0", fontSize: 18, textAlign: "left", cursor: "pointer", fontWeight: why === w ? 800 : 500 }}>
                      {w}<span style={{ width: 26, height: 26, borderRadius: "50%", border: "2px solid #c9cfdd" }} />
                    </button>
                  ))}
                  <button type="button" onClick={() => { window.location.href = "/swipe"; }} style={{ display: "block", margin: "18px auto 0", background: "none", border: "none", fontSize: 18, fontWeight: 700, cursor: "pointer" }}>Continuer sans répondre</button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
