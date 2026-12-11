import { requestRefund48Action } from "@/app/(app)/premium/guarantee-actions";
import type { Guarantee48Status } from "@/lib/premium/refundGuarantee";
import { GUARANTEE_1M, GUARANTEE_REFUND_DAYS, formatParis } from "@/lib/premium/guaranteeTerms";

// 4/12 (Nathan) : jauge de la garantie 48 h sur la page Premium. Le bouton de
// demande n'apparaît que si tous les critères sont remplis et pendant la
// fenêtre de demande ; sinon ce qu'il reste à faire.
const muted = "color-mix(in srgb, var(--color-text) 62%, transparent)";

const REFUND_MESSAGES: Record<string, string> = {
  confirm_required: "Coche la case pour certifier que tu n'as obtenu aucun entretien.",
  outside_window: "La demande n'est possible que pendant ta période de demande (dates ci-dessous).",
  not_eligible: "Tous les critères ne sont pas remplis : la demande n'est pas possible.",
  unavailable: "Aucune garantie n'est associée à ton achat.",
  error: "Un souci est survenu, réessaie dans une minute ou écris à contact@stageio.fr.",
};

function Row({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-start gap-2" style={{ marginTop: 6 }}>
      <span aria-hidden>{ok ? "" : "⬜"}</span>
      <span>{label}</span>
    </li>
  );
}

export function Guarantee48Card({ status, refund, now }: { status: Guarantee48Status; refund: string | null; now: number }) {
  // 11/12 : même carte pour la garantie 1 mois (200 candidatures en 30 jours).
  const required = status.required;
  const period = status.kind === "1m" ? "le premier mois" : "les 48 h";
  const name = status.kind === "1m" ? "Ta garantie 1 mois" : "Ta garantie 48 h";
  const apps = Math.min(status.applications, 999);
  const appsOk = status.applications >= required;
  const streakNeeded = status.kind === "1m" ? GUARANTEE_1M.streakDays : 0;
  const streakOk = status.streak === null || status.streak >= streakNeeded;
  const allOk = appsOk && status.cvDone && status.profileDone && streakOk;
  const missing: string[] = [];
  if (!appsOk) missing.push(`${required - status.applications} candidature(s)`);
  if (!status.cvDone) missing.push("ton CV");
  if (!status.profileDone) missing.push("ton profil complet");
  if (!streakOk) missing.push(`${streakNeeded} jours de connexion de suite`);
  const phase = now < status.opensAt.getTime() ? "running" : now <= status.closesAt.getTime() ? "open" : "closed";

  return (
    <div className="card" style={{ marginTop: 24, width: "100%", padding: "16px 16px", textAlign: "left", fontSize: 13.5, lineHeight: 1.5 }}>
      <p style={{ margin: 0, fontSize: 15, fontWeight: 800 }}>{name}</p>
      {status.requestedAt ? (
        <p style={{ margin: "6px 0 0" }}>
          Demande reçue le {formatParis(new Date(status.requestedAt))}. On vérifie tes candidatures et on te répond par email
          (remboursement sous {GUARANTEE_REFUND_DAYS} jours si tout est bon).
        </p>
      ) : phase === "closed" ? (
        <p style={{ margin: "6px 0 0", color: muted }}>Garantie expirée : la période de demande s&apos;est terminée le {formatParis(status.closesAt)}.</p>
      ) : (
        <>
          <p style={{ margin: "6px 0 0" }}>
            {phase === "running" ? (
              <>Envoie tes candidatures avant le <strong>{formatParis(status.deadline)}</strong>.</>
            ) : (
              <>{status.kind === "1m" ? "Ton premier mois est passé" : "Tes 48 h sont passées"}. Demande possible jusqu&apos;au <strong>{formatParis(status.closesAt)}</strong>.</>
            )}
          </p>
          <p style={{ margin: "8px 0 0", color: muted }}>
            Candidatures envoyées : <strong>{apps}</strong> / {required}
          </p>
          <div aria-hidden style={{ marginTop: 6, height: 6, borderRadius: 99, background: "var(--color-divider)", overflow: "hidden" }}>
            <div style={{ width: `${Math.min(100, (status.applications / required) * 100)}%`, height: "100%", background: "var(--color-accent)" }} />
          </div>
          <ul style={{ listStyle: "none", padding: 0, margin: "8px 0 0" }}>
            <Row ok={appsOk} label={`${required} candidatures envoyées avec Stageio dans ${period}`} />
            <Row ok={status.cvDone} label="CV ajouté sur Stageio" />
            <Row ok={status.profileDone} label="Profil complété" />
            {status.streak !== null ? (
              <Row ok={streakOk} label={`Connecté ${streakNeeded} jours de suite (record actuel : ${status.streak} jour${status.streak > 1 ? "s" : ""})`} />
            ) : null}
          </ul>
          {phase === "open" && allOk ? (
            <form action={requestRefund48Action} style={{ marginTop: 12 }}>
              <label className="flex items-start gap-2" style={{ fontSize: 13, cursor: "pointer" }}>
                <input type="checkbox" name="no_interview" required style={{ marginTop: 3 }} />
                <span>Je certifie sur l&apos;honneur n&apos;avoir obtenu aucun entretien dans {status.kind === "1m" ? "le mois" : "les 48 h"} suivant mon paiement{status.kind === "1m" ? ", et ne pas avoir résilié" : ""}.</span>
              </label>
              <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 12, height: 46, borderRadius: 999, fontWeight: 700 }}>
                Demander mon remboursement
              </button>
            </form>
          ) : phase === "open" ? (
            <p style={{ margin: "10px 0 0", fontWeight: 700 }}>
              Pas éligible : il manque {missing.join(", ")}. La garantie ne s&apos;applique que si tous les critères sont remplis.
            </p>
          ) : (
            !allOk && (
              <p style={{ margin: "10px 0 0", color: muted }}>
                Il te manque {missing.join(", ")}. Reviens quand tous les critères seront remplis.
              </p>
            )
          )}
        </>
      )}
      <p style={{ margin: "10px 0 0", fontSize: 12, color: muted }}>
        Un souci ? Écris-nous d&apos;abord à contact@stageio.fr, on répond sous 48 h. Conditions : CGV, section « Garantie ».
      </p>
      {refund && refund !== "requested" && REFUND_MESSAGES[refund] && (
        <p style={{ margin: "10px 0 0", fontSize: 12.5, fontWeight: 600, color: "var(--color-danger, #c0392b)" }}>{REFUND_MESSAGES[refund]}</p>
      )}
    </div>
  );
}
