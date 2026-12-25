"use client";

import { useState } from "react";
import { logParentLinkAction } from "@/app/(app)/premium/actions";

// « Envoyer le lien à un parent » (25/12) : en décembre, 4 personnes sur 10
// devant les prix étaient au collège ou au lycée, et rien ne permettait à
// quelqu'un d'autre de payer pour elles. Le lien signé (lib/premium/goLink.ts)
// ouvre /paiement sans connexion : il ne montre aucune donnée du compte.
// prominent : collégiens et lycéens ; sinon une simple ligne sous les formules.
export function ParentPayLink({ url, prominent }: { url: string; prominent: boolean }) {
  const [state, setState] = useState<"idle" | "sent" | "copied" | "manual">("idle");
  const text = "Je cherche un stage ou un emploi avec Stageio. Si tu es d'accord, tu peux voir les formules et payer ici :";

  async function send() {
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
      } catch {
        return; // partage annulé
      }
      setState("sent");
    } else {
      try {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setState("copied");
      } catch {
        setState("manual");
      }
    }
    void logParentLinkAction().catch(() => undefined);
  }

  const done =
    state === "sent"
      ? "C'est envoyé. Ton prix de bienvenue tient 48 h pour ce lien."
      : state === "copied"
        ? "Lien copié : colle-le dans un message. Ton prix de bienvenue tient 48 h."
        : null;

  if (!prominent) {
    return (
      <div style={{ margin: "14px 0 0", textAlign: "center", fontSize: 13.5 }}>
        <button type="button" onClick={() => void send()} style={{ background: "none", border: "none", padding: 8, cursor: "pointer", fontSize: 13.5, fontWeight: 700, color: "var(--color-accent-700)", textDecoration: "underline" }}>
          Quelqu&apos;un paie pour toi ? Envoie-lui le lien
        </button>
        <Status done={done} manual={state === "manual" ? url : null} />
      </div>
    );
  }
  return (
    <section style={{ margin: "16px 0 0", padding: "14px", borderRadius: 16, border: "2px solid var(--color-accent)", background: "#fff" }}>
      <h2 style={{ fontSize: 17, margin: 0, lineHeight: 1.3 }}>Un parent paie pour toi ?</h2>
      <p style={{ margin: "5px 0 0", fontSize: 13.5, lineHeight: 1.45 }}>
        Envoie-lui le lien par message. Il voit les formules, choisit et paie depuis son téléphone, sans se connecter.
      </p>
      <button type="button" className="btn btn-secondary btn-block" onClick={() => void send()} style={{ marginTop: 12, height: 48, fontSize: 15, fontWeight: 700 }}>
        Envoyer le lien à un parent
      </button>
      <Status done={done} manual={state === "manual" ? url : null} />
    </section>
  );
}

function Status({ done, manual }: { done: string | null; manual: string | null }) {
  return (
    <div role="status">
      {done && <p style={{ margin: "8px 0 0", fontSize: 13, fontWeight: 700, lineHeight: 1.4, color: "var(--color-accent-700)" }}>{done}</p>}
      {manual && <input readOnly aria-label="Lien de paiement à copier" value={manual} onFocus={(e) => e.target.select()} className="input" style={{ width: "100%", marginTop: 8, fontSize: 12.5 }} />}
    </div>
  );
}
