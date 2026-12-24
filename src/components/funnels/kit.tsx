"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import { AVAILABILITY_OPTIONS } from "@/lib/onboarding/options";

// Éléments communs aux funnels Stageia et Jowbly (test du 16/12) : état du
// parcours, événements d'analyse (mêmes noms que l'onboarding actuel), et
// enregistrement du profil à la fin (mêmes colonnes que OnboardingWizard).

export type FlowData = {
  contracts: string[];
  jobs: string[];
  skills: string[];
  cities: string[];
  km: number;
  experience: string | null;
  available: string | null;
  firstName: string;
  cvFile: File | null;
  extra: Record<string, string | string[] | number>;
};

export const emptyData = (): FlowData => ({ contracts: [], jobs: [], skills: [], cities: [], km: 30, experience: null, available: null, firstName: "", cvFile: null, extra: {} });

export async function logFunnelEvent(userId: string, type: "onboarding_step_viewed" | "onboarding_step_completed" | "onboarding_answer", metadata: Record<string, unknown>) {
  const { error } = await createClient().from("user_events").insert({ user_id: userId, event_type: type, metadata: metadata as never });
  if (error) console.error("funnel event failed", error.message);
}

/** Parcours à étapes : index, retour, et événements « étape vue / terminée ». */
export function useFlow(userId: string, funnel: "stageia" | "jowbly", ids: readonly string[]) {
  const [index, setIndex] = useState(0);
  const seen = useRef<string | null>(null);
  const id = ids[Math.min(index, ids.length - 1)];
  useEffect(() => {
    if (seen.current === id) return;
    seen.current = id;
    void logFunnelEvent(userId, "onboarding_step_viewed", { step: `${funnel}:${id}` });
  }, [id, userId, funnel]);
  const next = useCallback(() => {
    void logFunnelEvent(userId, "onboarding_step_completed", { step: `${funnel}:${id}` });
    setIndex((i) => Math.min(i + 1, ids.length - 1));
  }, [userId, funnel, id, ids.length]);
  const back = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);
  const goTo = useCallback((target: string) => {
    const i = ids.indexOf(target);
    if (i >= 0) setIndex(i);
  }, [ids]);
  return { id, index, next, back, goTo, total: ids.length };
}

const LOOKING_FOR: Record<string, string> = { stage: "stage", alternance: "alternance", cdi: "cdi", cdd: "cdd" };

/** Enregistre le profil et termine l'onboarding (comme OnboardingWizard.persistProfile). */
export async function persistFunnelProfile(userId: string, data: FlowData): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createClient();
  let cvPath: string | null = null;
  let cvUploadedAt: string | null = null;
  if (data.cvFile) {
    const ext = data.cvFile.name.split(".").pop();
    const path = `${userId}/cv-${Date.now()}.${ext}`;
    const upload = await supabase.storage.from("cvs").upload(path, data.cvFile, { upsert: true });
    if (!upload.error) {
      cvPath = path;
      cvUploadedAt = new Date().toISOString();
    }
  }
  const option = AVAILABILITY_OPTIONS.find((o) => o.label === data.available);
  let availabilityDate: string | null = null;
  if (option && option.daysFromNow !== null) {
    const d = new Date();
    d.setDate(d.getDate() + option.daysFromNow);
    availabilityDate = d.toISOString().slice(0, 10);
  }
  const mobility = data.km <= 15 ? "Sur place uniquement" : data.km <= 50 ? "Mobile dans la région" : "Mobile en France";
  const patch: Record<string, unknown> = {
    skills: data.skills,
    target_jobs: data.jobs,
    city: data.cities[0] ?? "",
    mobility,
    looking_for: data.contracts.map((c) => LOOKING_FOR[c]).filter(Boolean),
    experience_level: data.experience,
    availability_date: availabilityDate,
    onboarding_completed: true,
    onboarding_completed_at: new Date().toISOString(),
  };
  if (cvPath) {
    patch.cv_path = cvPath;
    patch.cv_uploaded_at = cvUploadedAt;
  }
  if (data.firstName.trim()) patch.full_name = data.firstName.trim();
  const { error } = await supabase.from("profiles").update(patch as never).eq("id", userId);
  if (error) return { ok: false, error: error.message };
  void logFunnelEvent(userId, "onboarding_step_completed", { step: "outro" });
  return { ok: true };
}

/** Mots du récap enregistrés dans l'historique (questions sans colonne dédiée). */
export function logAnswers(userId: string, extra: FlowData["extra"]) {
  for (const [question, answer] of Object.entries(extra)) void logFunnelEvent(userId, "onboarding_answer", { question, answer });
}

// --- Éléments d'interface (thème passé par le funnel) ---

export type Theme = {
  bg: string;
  text: string;
  muted: string;
  card: string;
  cardBorder: string;
  accent: string;
  accentText: string;
  selected: string;
  font?: string;
};

export function Page({ theme, children, center }: { theme: Theme; children: ReactNode; center?: boolean }) {
  return (
    <div style={{ minHeight: "100dvh", background: theme.bg, color: theme.text, display: "flex", flexDirection: "column", alignItems: "center", fontFamily: theme.font }}>
      <div style={{ width: "100%", maxWidth: 480, flex: 1, display: "flex", flexDirection: "column", padding: "20px 20px 28px", justifyContent: center ? "center" : "flex-start" }}>
        <span style={{ alignSelf: "center", display: "inline-flex", background: "linear-gradient(130deg,#0b7a43,#0f9c56,#2fb06a)", borderRadius: 18, padding: "10px 18px", marginBottom: 18 }}>
          <Image src="/logo-fond-sombre.svg" alt="Stageio" width={118} height={34} priority unoptimized />
        </span>
        {children}
      </div>
    </div>
  );
}

export function Title({ children, size = 30 }: { children: ReactNode; size?: number }) {
  return <h1 style={{ fontSize: size, lineHeight: 1.12, fontWeight: 800, letterSpacing: "-0.02em", margin: "0 0 12px" }}>{children}</h1>;
}

export function Sub({ theme, children }: { theme: Theme; children: ReactNode }) {
  return <p style={{ fontSize: 16, lineHeight: 1.5, margin: "0 0 20px", color: theme.muted }}>{children}</p>;
}

export function Option({ theme, label, hint, selected, onClick, multi, number }: { theme: Theme; label: string; hint?: string; selected: boolean; onClick: () => void; multi?: boolean; number?: number }) {
  const style: CSSProperties = { display: "flex", alignItems: "center", gap: 14, width: "100%", textAlign: "left", padding: "16px 18px", marginBottom: 10, borderRadius: 22, cursor: "pointer", background: selected ? theme.selected : theme.card, border: `1.5px solid ${selected ? theme.accent : theme.cardBorder}`, color: theme.text, fontSize: 17, fontWeight: 600 };
  return (
    <button type="button" onClick={onClick} style={style} aria-pressed={selected}>
      <span style={{ flexShrink: 0, width: 30, height: 30, borderRadius: multi ? 8 : 15, border: `1.5px solid ${selected ? theme.accent : theme.cardBorder}`, background: selected ? theme.accent : "transparent", color: theme.accentText, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14 }}>{selected ? "✓" : number ?? ""}</span>
      <span style={{ flex: 1 }}>
        {label}
        {hint && <span style={{ display: "block", fontWeight: 400, fontSize: 14, color: theme.muted, marginTop: 2 }}>{hint}</span>}
      </span>
    </button>
  );
}

export function Chip({ theme, label, selected, onClick }: { theme: Theme; label: string; selected?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={!!selected} style={{ padding: "10px 16px", borderRadius: 999, margin: "0 8px 8px 0", cursor: "pointer", fontSize: 15, fontWeight: 600, background: selected ? theme.selected : theme.card, color: theme.text, border: `1.5px solid ${selected ? theme.accent : theme.cardBorder}` }}>
      {selected ? "✓ " : "+ "}
      {label}
    </button>
  );
}

export function TextField({ theme, value, onChange, placeholder, onEnter }: { theme: Theme; value: string; onChange: (v: string) => void; placeholder: string; onEnter?: () => void }) {
  return (
    <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} onKeyDown={(e) => e.key === "Enter" && onEnter?.()} style={{ width: "100%", padding: "16px 18px", borderRadius: 22, fontSize: 17, background: theme.card, color: theme.text, border: `1.5px solid ${theme.cardBorder}`, marginBottom: 14, outline: "none" }} />
  );
}

export function Footer({ theme, label, onClick, disabled, onBack }: { theme: Theme; label: string; onClick: () => void; disabled?: boolean; onBack?: () => void }) {
  return (
    <div style={{ marginTop: "auto", paddingTop: 18 }}>
      <button type="button" onClick={onClick} disabled={disabled} style={{ width: "100%", padding: "17px 20px", borderRadius: 999, border: "none", fontSize: 18, fontWeight: 700, cursor: disabled ? "default" : "pointer", background: theme.accent, color: theme.accentText, opacity: disabled ? 0.4 : 1 }}>
        {label}
      </button>
      {onBack && (
        <button type="button" onClick={onBack} style={{ display: "block", margin: "12px auto 0", background: "none", border: "none", color: theme.muted, fontSize: 15, cursor: "pointer" }}>
          ‹ Retour
        </button>
      )}
    </div>
  );
}

export const toggle = (list: string[], v: string, max = 99) => (list.includes(v) ? list.filter((x) => x !== v) : list.length >= max ? list : [...list, v]);
