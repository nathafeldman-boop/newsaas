"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addOfferAction, readOfferLinkAction } from "@/app/(app)/ajouter/actions";

const CONTRACTS = [
  { value: "alternance", label: "Alternance" },
  { value: "stage", label: "Stage" },
  { value: "cdi", label: "CDI" },
  { value: "cdd", label: "CDD" },
];
const EMPTY = { title: "", company: "", location: "", contractType: "", description: "" };
type Fields = typeof EMPTY;

export function AddOfferForm({ initialLink = "" }: { initialLink?: string }) {
  const router = useRouter();
  const [link, setLink] = useState(initialLink);
  const [fields, setFields] = useState<Fields | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reading, startReading] = useTransition();
  const [saving, startSaving] = useTransition();

  const set = (key: keyof Fields, value: string) => setFields((f) => ({ ...(f ?? EMPTY), [key]: value }));

  function read() {
    if (!link.trim() || reading) return;
    setError(null);
    startReading(async () => {
      const result = await readOfferLinkAction(link).catch(() => null);
      if (!result) return setError("Connexion perdue. Réessaie.");
      if (!result.ok) return setError(result.error);
      const { draft, complete } = result;
      setFields({ ...draft, contractType: draft.contractType && draft.contractType !== "stage_scolaire" ? draft.contractType : "" });
      setNote(complete ? "On a tout trouvé. Vérifie, puis lance ta candidature." : draft.title ? "Complète ce qui manque, puis lance ta candidature." : "Ce site ne laisse pas lire ses annonces. Remplis ces 4 infos, on s'occupe du reste.");
    });
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!fields || saving) return;
    setError(null);
    startSaving(async () => {
      const result = await addOfferAction({ link, ...fields }).catch(() => null);
      if (!result) return setError("Connexion perdue. Réessaie.");
      if (!result.ok) return setError(result.error);
      router.push(`/candidature/${result.offerId}`);
    });
  }

  return (
    <div className="card elev-sm mt-5" style={{ padding: "var(--space-6)" }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          read();
        }}
        className="field"
      >
        <label htmlFor="offer-link">Lien de l&apos;offre</label>
        <input id="offer-link" className="input" type="text" inputMode="url" autoComplete="off" placeholder="https://…" value={link} onChange={(e) => setLink(e.target.value)} style={{ height: 52, fontSize: 16 }} />
        {!fields && (
          <>
            <button type="submit" className="btn btn-primary btn-block" disabled={reading || !link.trim()} style={{ height: 52, borderRadius: 999, fontWeight: 800, fontSize: 16 }}>
              {reading ? "Lecture de l'offre…" : "Continuer"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setFields(EMPTY)} style={{ marginTop: 8, fontSize: 14 }}>
              Je n&apos;ai pas de lien
            </button>
          </>
        )}
      </form>

      {fields && (
        <form onSubmit={save} className="mt-4 flex flex-col gap-3">
          {note && <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "var(--color-accent-700)" }}>{note}</p>}
          {(
            [
              ["title", "Poste", "Assistant marketing"],
              ["company", "Entreprise", "Nom de l'entreprise"],
              ["location", "Ville", "Lyon"],
            ] as const
          ).map(([key, label, placeholder]) => (
            <div className="field" key={key}>
              <label htmlFor={`offer-${key}`}>{label}</label>
              <input id={`offer-${key}`} className="input" required maxLength={140} value={fields[key]} placeholder={placeholder} onChange={(e) => set(key, e.target.value)} style={{ height: 48, fontSize: 16 }} />
            </div>
          ))}
          <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
            <legend style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Contrat</legend>
            <div className="flex flex-wrap gap-2">
              {CONTRACTS.map((c) => (
                <button key={c.value} type="button" aria-pressed={fields.contractType === c.value} onClick={() => set("contractType", c.value)} className={`btn ${fields.contractType === c.value ? "btn-primary" : "btn-secondary"}`} style={{ borderRadius: 999, minHeight: 44 }}>
                  {c.label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="field">
            <label htmlFor="offer-description">Texte de l&apos;annonce (facultatif)</label>
            <textarea id="offer-description" className="input" rows={5} maxLength={8000} value={fields.description} placeholder="Colle-le ici : ta lettre reprendra les missions." onChange={(e) => set("description", e.target.value)} style={{ fontSize: 16, lineHeight: 1.45, padding: 12 }} />
          </div>
          <button type="submit" className="btn btn-primary btn-block" disabled={saving || !fields.contractType} style={{ height: 54, borderRadius: 999, fontWeight: 800, fontSize: 16 }}>
            {saving ? "Un instant…" : "Préparer ma candidature"}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" style={{ margin: "12px 0 0", fontSize: 14, fontWeight: 600, color: "#b3261e" }}>
          {error}
        </p>
      )}
    </div>
  );
}
