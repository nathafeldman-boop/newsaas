"use client";

import { useEffect, useState } from "react";
import { TOP_CITIES } from "@/lib/onboarding/options";
import { funnelPreviewAction, type FunnelPreview } from "@/app/onboarding/funnelActions";
import { Chip, Footer, Option, Page, Sub, TextField, Title, emptyData, logAnswers, persistFunnelProfile, toggle, useFlow, type FlowData, type Theme } from "./kit";

// Funnel « Stageia » (test des funnels, 16/12 ; copie faite avec l'accord de
// ses créateurs) : mêmes écrans, mêmes questions, même ordre et même style.
// Les chiffres (offres trouvées, offres affichées) viennent de notre base.

const LIGHT: Theme = { bg: "#f4f6fb", text: "#0b1020", muted: "#6b7691", card: "#ffffff", cardBorder: "#dfe5f1", accent: "#3355b8", accentText: "#ffffff", selected: "#eaf0ff", font: "Inter, system-ui, sans-serif" };
const DARK: Theme = { ...LIGHT, bg: "linear-gradient(180deg,#0e1a3d 0%,#060b1c 100%)", text: "#ffffff", muted: "#9fb0d6", card: "#162247", cardBorder: "#27376a", selected: "#1f3170" };

const CHANGES = ["Le salaire", "Les horaires", "La fatigue physique", "Le trajet", "L'ambiance", "Les perspectives d'évolution", "Rien de précis"];
const CURRENT_JOBS = ["ATSEM", "Livreur", "Vendeur", "Serveur", "Aide-soignant", "Caissier", "Agent d'entretien", "Étudiant"];
const GOALS = [
  { label: "Changer de métier", hint: "Je veux faire autre chose", contract: "cdi" },
  { label: "Un CDI", hint: "Un poste stable", contract: "cdi" },
  { label: "Une alternance", hint: "Apprentissage ou contrat pro", contract: "alternance" },
  { label: "Un stage", hint: "Pour valider mon diplôme ou découvrir un métier", contract: "stage" },
];
const LEVELS = [
  { label: "Étudiant", hint: "Je cherche un stage ou une alternance", value: "Aucune expérience" },
  { label: "Débutant", hint: "Moins d'un an d'expérience", value: "Stage(s) réalisé(s)" },
  { label: "1 à 2 ans", hint: "Premières expériences", value: "1-2 ans" },
  { label: "3 à 5 ans", hint: "Expérience confirmée", value: "3-5 ans" },
  { label: "Plus de 5 ans", hint: "Profil expérimenté", value: "5 ans et plus" },
];
const WHEN = [
  { label: "Dès que possible", hint: "Je suis disponible maintenant", value: "Dès que possible" },
  { label: "Dans le mois", value: "Dans 1 mois" },
  { label: "Dans 2 à 3 mois", value: "Dans 3 mois" },
  { label: "Je regarde juste", hint: "Pas pressé", value: "Je ne sais pas encore" },
];
const JOB_SUGGESTIONS = ["Vendeur", "Conseiller commercial", "Assistant administratif", "Assistant RH", "Aide-soignant", "Agent d'accueil", "Caissier", "Serveur", "Livreur", "Comptable", "Assistant marketing", "Agent d'entretien", "Chauffeur", "Cuisinier", "Magasinier", "Opérateur de production"];
const SKILL_SUGGESTIONS = ["Relation client", "Vente", "Organisation", "Travail d'équipe", "Rigueur", "Autonomie", "Communication", "Bureautique", "Caisse", "Gestion de stock", "Accueil", "Polyvalence"];
const LOADING = ["On lit ton profil", "On cherche les offres autour de toi", "On calcule ta compatibilité", "On trie les meilleures offres"];

function Progress({ theme, index, total }: { theme: Theme; index: number; total: number }) {
  return (
    <div style={{ display: "flex", gap: 6, margin: "6px 0 34px" }}>
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} style={{ flex: 1, height: 4, borderRadius: 4, background: i <= index ? "linear-gradient(90deg,#3355b8,#34b4f2)" : theme.cardBorder }} />
      ))}
    </div>
  );
}

function Kicker({ theme, children }: { theme: Theme; children: string }) {
  return <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: theme.accent, marginBottom: 14 }}>{`[ ${children} ]`}</div>;
}

export function StageiaFlow({ userId, firstName }: { userId: string; firstName: string | null }) {
  const [data, setData] = useState<FlowData>(() => ({ ...emptyData(), firstName: firstName ?? "" }));
  const [cvChoice, setCvChoice] = useState<"file" | "paste" | "questions" | null>(null);
  const [pasted, setPasted] = useState("");
  const [query, setQuery] = useState("");
  const [loadStep, setLoadStep] = useState(0);
  const [preview, setPreview] = useState<FunnelPreview | null>(null);
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const questionsPath = cvChoice === "questions";
  const ids = ["intro", "goal", "job", "change", "where", "cv", "post", ...(questionsPath ? ["level", "skills"] : []), "when", "loading", "result"] as const;
  const flow = useFlow(userId, "stageia", ids);
  // Ce qui est tapé dans un champ compte même sans appui sur Entrée (trou du 17/12 :
  // « Continuer » restait grisé tant que le métier tapé n'était pas validé).
  const typed = query.trim();
  const withTyped = (list: string[], max = 99) => (typed && !list.includes(typed) && list.length < max ? [...list, typed] : list);
  const commitAndNext = (key: "cities" | "jobs" | "skills", max = 99) => {
    set({ [key]: withTyped(data[key], max) } as Partial<FlowData>);
    setQuery("");
    flow.next();
  };
  const set = (patch: Partial<FlowData>) => setData((d) => ({ ...d, ...patch }));
  const setExtra = (k: string, v: string | string[]) => setData((d) => ({ ...d, extra: { ...d.extra, [k]: v } }));
  const barTotal = questionsPath ? 10 : 8;
  const barIndex = Math.max(flow.index, 1);

  useEffect(() => {
    if (flow.id !== "loading") return;
    let cancelled = false;
    void (async () => {
      logAnswers(userId, data.extra);
      const saved = await persistFunnelProfile(userId, data);
      if (cancelled) return;
      if (!saved.ok) setError(saved.error);
      const found = await funnelPreviewAction({ contracts: data.contracts, jobs: data.jobs, city: data.cities[0] ?? "" }).catch(() => ({ count: 0, offers: [] }));
      if (!cancelled) setPreview(found);
    })();
    const timer = setInterval(() => setLoadStep((s) => Math.min(s + 1, LOADING.length)), 1100);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow.id]);

  useEffect(() => {
    if (flow.id === "loading" && loadStep >= LOADING.length && preview) {
      const t = setTimeout(() => setAsked(true), 500);
      return () => clearTimeout(t);
    }
  }, [flow.id, loadStep, preview]);

  const chrome = (kicker: string, children: React.ReactNode, footer: React.ReactNode) => (
    <Page theme={LIGHT}>
      <Progress theme={LIGHT} index={barIndex - 1} total={barTotal} />
      <Kicker theme={LIGHT}>{`${String(barIndex).padStart(2, "0")} / ${String(barTotal).padStart(2, "0")} · ${kicker}`}</Kicker>
      {children}
      {footer}
    </Page>
  );

  if (flow.id === "intro") {
    return (
      <Page theme={DARK} center>
        <Title size={44}>
          Trouve un travail qui te <span style={{ color: "#4a8bef" }}>correspond vraiment</span>
        </Title>
        <Sub theme={DARK}>Quelques questions, et Stageio te montre les offres faites pour toi. Ensuite, tu candidates en un geste.</Sub>
        <button type="button" onClick={flow.next} style={{ alignSelf: "center", padding: "20px 34px", borderRadius: 999, border: "none", background: "#3355b8", color: "#fff", fontSize: 20, fontWeight: 700, cursor: "pointer" }}>
          Commencer →
        </button>
        <p style={{ textAlign: "center", marginTop: 22, fontFamily: "ui-monospace, monospace", fontSize: 12, letterSpacing: "0.12em", color: DARK.muted }}>[ 2 MINUTES · TES RÉPONSES RESTENT PRIVÉES ]</p>
      </Page>
    );
  }

  if (flow.id === "goal") {
    return chrome(
      "Ton objectif",
      <>
        <Title>
          Tu cherches <span style={{ color: "#3b8be0" }}>quoi ?</span>
        </Title>
        <div style={{ marginTop: 18 }}>
          {GOALS.map((g) => (
            <Option key={g.label} theme={LIGHT} label={g.label} hint={g.hint} selected={data.contracts[0] === g.contract && data.extra.goal === g.label} onClick={() => { set({ contracts: [g.contract] }); setExtra("goal", g.label); setTimeout(flow.next, 220); }} />
          ))}
        </div>
      </>,
      <Footer theme={LIGHT} label="Continuer →" onClick={flow.next} disabled={!data.extra.goal} onBack={flow.back} />,
    );
  }

  if (flow.id === "job") {
    const current = (data.extra.current as string) ?? "";
    return chrome(
      "Ton métier",
      <>
        <Title>
          Ton métier <span style={{ color: "#3b8be0" }}>actuel</span>
        </Title>
        <Sub theme={LIGHT}>Ou ce que tu fais en ce moment. Ça nous dit ce que tu sais déjà faire.</Sub>
        <TextField theme={LIGHT} value={current} onChange={(v) => setExtra("current", v)} placeholder="Ex. ATSEM, livreur, vendeuse..." />
        <div>
          {CURRENT_JOBS.map((j) => (
            <Chip key={j} theme={LIGHT} label={j} selected={current === j} onClick={() => setExtra("current", j)} />
          ))}
        </div>
        <button type="button" onClick={() => { setExtra("current", "Pas encore de métier"); flow.next(); }} style={{ background: "none", border: "none", borderBottom: `1.5px solid ${LIGHT.cardBorder}`, alignSelf: "flex-start", color: LIGHT.muted, fontSize: 16, padding: "2px 0", marginTop: 10, cursor: "pointer" }}>
          Je n&apos;ai pas encore de métier →
        </button>
      </>,
      <Footer theme={LIGHT} label="Continuer →" onClick={flow.next} disabled={!current.trim()} onBack={flow.back} />,
    );
  }

  if (flow.id === "change") {
    const picked = (data.extra.change as string[]) ?? [];
    return chrome(
      "Ce qui compte",
      <>
        <Title>
          Qu&apos;est-ce que tu veux <span style={{ color: "#3b8be0" }}>changer ?</span>
        </Title>
        <Sub theme={LIGHT}>Plusieurs réponses possibles.</Sub>
        {CHANGES.map((c) => (
          <Option key={c} theme={LIGHT} multi label={c} selected={picked.includes(c)} onClick={() => setExtra("change", toggle(picked, c))} />
        ))}
      </>,
      <Footer theme={LIGHT} label="Continuer →" onClick={flow.next} disabled={picked.length === 0} onBack={flow.back} />,
    );
  }

  if (flow.id === "where") {
    return chrome(
      "Ton secteur",
      <>
        <Title>
          Où tu <span style={{ color: "#3b8be0" }}>veux travailler ?</span>
        </Title>
        <Sub theme={LIGHT}>Ta ville, et la distance que tu acceptes pour y aller.</Sub>
        <TextField theme={LIGHT} value={query} onChange={setQuery} placeholder="Tape une ville, ex. Lyon" onEnter={() => { if (query.trim()) { set({ cities: toggle(data.cities, query.trim(), 3) }); setQuery(""); } }} />
        <div style={{ color: LIGHT.muted, fontSize: 14, margin: "0 0 10px" }}>{data.cities.length} sur 3 choisie{data.cities.length > 1 ? "s" : ""}</div>
        <div>
          {[...data.cities.filter((c) => !TOP_CITIES.includes(c)), ...TOP_CITIES.slice(0, 12)].map((c) => (
            <Chip key={c} theme={LIGHT} label={c} selected={data.cities.includes(c)} onClick={() => set({ cities: toggle(data.cities, c, 3) })} />
          ))}
        </div>
        <div style={{ background: LIGHT.card, border: `1.5px solid ${LIGHT.cardBorder}`, borderRadius: 24, padding: 20, marginTop: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", color: LIGHT.muted, fontSize: 17 }}>
            <span>Jusqu&apos;à</span>
            <span style={{ fontSize: 40, fontWeight: 800, color: LIGHT.text }}>
              {data.km}
              <span style={{ fontSize: 18, color: LIGHT.muted }}>km</span>
            </span>
          </div>
          <input type="range" min={5} max={100} step={5} value={data.km} onChange={(e) => set({ km: Number(e.target.value) })} style={{ width: "100%", accentColor: LIGHT.accent }} />
          <div style={{ display: "flex", justifyContent: "space-between", color: LIGHT.muted, fontSize: 14 }}>
            {[5, 15, 30, 50, 100].map((k) => (
              <span key={k}>{k}</span>
            ))}
          </div>
        </div>
      </>,
      <Footer theme={LIGHT} label="Continuer →" onClick={() => commitAndNext("cities", 3)} disabled={data.cities.length === 0 && !typed} onBack={flow.back} />,
    );
  }

  if (flow.id === "cv") {
    return chrome(
      "Ton CV",
      <>
        <Title>
          Ajoute ton <span style={{ color: "#3b8be0" }}>CV</span>
        </Title>
        <Sub theme={LIGHT}>On le lit pour remplir le reste pour toi. Il reste privé.</Sub>
        <label style={{ display: "flex", alignItems: "center", gap: 16, padding: 22, borderRadius: 28, border: `2px dashed ${LIGHT.cardBorder}`, background: LIGHT.card, cursor: "pointer" }}>
          <span style={{ width: 60, height: 60, borderRadius: 18, background: LIGHT.accent, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26 }}>↑</span>
          <span style={{ fontSize: 19, fontWeight: 700 }}>
            {data.cvFile ? data.cvFile.name : "Dépose ton CV en PDF"}
            <span style={{ display: "block", fontSize: 15, fontWeight: 400, color: LIGHT.muted }}>ou clique pour choisir un fichier</span>
          </span>
          <input type="file" accept=".pdf,.doc,.docx" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0] ?? null; set({ cvFile: f }); setCvChoice(f ? "file" : null); }} />
        </label>
        <button type="button" onClick={() => setCvChoice("paste")} style={{ background: "none", border: "none", borderBottom: `1.5px solid ${LIGHT.cardBorder}`, color: LIGHT.muted, fontSize: 17, padding: "2px 0", margin: "18px 0", alignSelf: "flex-start", cursor: "pointer" }}>
          Coller le texte à la place
        </button>
        {cvChoice === "paste" && <textarea value={pasted} onChange={(e) => { setPasted(e.target.value); setExtra("cv_text", e.target.value.slice(0, 6000)); }} rows={6} placeholder="Colle le texte de ton CV ici" style={{ width: "100%", padding: 14, borderRadius: 18, border: `1.5px solid ${LIGHT.cardBorder}`, fontSize: 15, marginBottom: 14 }} />}
        <div style={{ textAlign: "center", color: LIGHT.muted, margin: "6px 0 14px" }}>ou</div>
        <Option theme={LIGHT} label="Réponds à 3 questions rapides" hint="Le poste visé, ton expérience, tes compétences" selected={cvChoice === "questions"} onClick={() => setCvChoice("questions")} />
      </>,
      <Footer theme={LIGHT} label="Continuer →" onClick={flow.next} disabled={!(cvChoice === "questions" || data.cvFile || pasted.trim().length > 20)} onBack={flow.back} />,
    );
  }

  if (flow.id === "post") {
    const q = typed.toLowerCase();
    const list = [...data.jobs.filter((j) => !JOB_SUGGESTIONS.includes(j)), ...JOB_SUGGESTIONS].filter((j) => !q || j.toLowerCase().includes(q) || data.jobs.includes(j));
    return chrome(
      "Le poste visé",
      <>
        <Title>
          Quel poste <span style={{ color: "#3b8be0" }}>vises-tu ?</span>
        </Title>
        <Sub theme={LIGHT}>Jusqu&apos;à 3 métiers. Préfère un intitulé courant : on trouvera plus d&apos;offres.</Sub>
        <TextField theme={LIGHT} value={query} onChange={setQuery} placeholder="Tape un métier, ex. Assistant marketing" onEnter={() => { if (typed) { set({ jobs: toggle(data.jobs, typed, 3) }); setQuery(""); } }} />
        {typed && !data.jobs.includes(typed) && !JOB_SUGGESTIONS.some((j) => j.toLowerCase() === q) && (
          <Option theme={LIGHT} multi label={`Ajouter « ${typed} »`} selected={false} onClick={() => { set({ jobs: toggle(data.jobs, typed, 3) }); setQuery(""); }} />
        )}
        <div style={{ color: LIGHT.muted, fontSize: 14, margin: "0 0 10px" }}>{data.jobs.length} sur 3 choisi{data.jobs.length > 1 ? "s" : ""}</div>
        {list.slice(0, 10).map((j) => (
          <Option key={j} theme={LIGHT} multi label={j} selected={data.jobs.includes(j)} onClick={() => set({ jobs: toggle(data.jobs, j, 3) })} />
        ))}
      </>,
      <Footer theme={LIGHT} label="Continuer →" onClick={() => commitAndNext("jobs", 3)} disabled={data.jobs.length === 0 && !typed} onBack={flow.back} />,
    );
  }

  if (flow.id === "level") {
    return chrome(
      "Ton parcours",
      <>
        <Title>
          Où en es-tu <span style={{ color: "#3b8be0" }}>aujourd&apos;hui ?</span>
        </Title>
        {LEVELS.map((l) => (
          <Option key={l.label} theme={LIGHT} label={l.label} hint={l.hint} selected={data.experience === l.value} onClick={() => { set({ experience: l.value }); setTimeout(flow.next, 220); }} />
        ))}
      </>,
      <Footer theme={LIGHT} label="Continuer →" onClick={flow.next} disabled={!data.experience} onBack={flow.back} />,
    );
  }

  if (flow.id === "skills") {
    return chrome(
      "Tes compétences",
      <>
        <Title>
          Ce que tu <span style={{ color: "#3b8be0" }}>sais faire</span>
        </Title>
        <Sub theme={LIGHT}>Choisis-en quelques-unes, ou ajoute les tiennes.</Sub>
        <TextField theme={LIGHT} value={query} onChange={setQuery} placeholder="Ajouter une compétence" onEnter={() => { if (query.trim()) { set({ skills: toggle(data.skills, query.trim()) }); setQuery(""); } }} />
        <div style={{ color: LIGHT.muted, fontSize: 14, margin: "0 0 10px" }}>{data.skills.length} compétence{data.skills.length > 1 ? "s" : ""} sélectionnée{data.skills.length > 1 ? "s" : ""}</div>
        <div>
          {[...data.skills.filter((s) => !SKILL_SUGGESTIONS.includes(s)), ...SKILL_SUGGESTIONS].map((s) => (
            <Chip key={s} theme={LIGHT} label={s} selected={data.skills.includes(s)} onClick={() => set({ skills: toggle(data.skills, s) })} />
          ))}
        </div>
      </>,
      <Footer theme={LIGHT} label="Continuer →" onClick={() => commitAndNext("skills")} disabled={data.skills.length === 0 && !typed} onBack={flow.back} />,
    );
  }

  if (flow.id === "when") {
    return chrome(
      "Ta disponibilité",
      <>
        <Title>
          Tu veux <span style={{ color: "#3b8be0" }}>commencer quand ?</span>
        </Title>
        {WHEN.map((w) => (
          <Option key={w.label} theme={LIGHT} label={w.label} hint={w.hint} selected={data.available === w.value} onClick={() => set({ available: w.value })} />
        ))}
      </>,
      <Footer theme={LIGHT} label="Voir mes offres →" onClick={flow.next} disabled={!data.available} onBack={flow.back} />,
    );
  }

  if (flow.id === "loading") {
    const pct = Math.round((Math.min(loadStep, LOADING.length) / LOADING.length) * 100);
    return (
      <Page theme={DARK} center>
        <Kicker theme={DARK}>On cherche tes offres</Kicker>
        <div style={{ alignSelf: "center", width: 220, height: 220, borderRadius: "50%", border: "10px solid #27376a", borderTopColor: "#34b4f2", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", margin: "10px 0 34px" }}>
          <div style={{ fontSize: 48, fontWeight: 800 }}>{pct}%</div>
          <div style={{ color: DARK.muted }}>Recherche en cours...</div>
        </div>
        {LOADING.map((l, i) => (
          <Option key={l} theme={DARK} label={l} selected={i < loadStep} onClick={() => {}} />
        ))}
        {error && <p style={{ color: "#ff8a8a" }}>Ton profil n&apos;a pas pu être enregistré ({error}). Tu pourras le compléter depuis ton compte.</p>}
        {asked && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(3,6,18,.7)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 40 }}>
            <div style={{ background: "#fff", color: "#0b1020", width: "100%", maxWidth: 480, borderRadius: "34px 34px 0 0", padding: "28px 24px 32px" }}>
              <h2 style={{ fontSize: 28, lineHeight: 1.15, margin: "0 0 10px" }}>Tu veux qu&apos;on te prévienne des nouvelles offres ?</h2>
              <p style={{ color: "#4b5671", fontSize: 17, lineHeight: 1.5, margin: "0 0 22px" }}>Stageio t&apos;envoie les nouvelles offres qui correspondent à ton profil. Tu vois chaque offre avant de candidater.</p>
              <button type="button" onClick={() => { setExtra("daily_alert", "oui"); flow.next(); }} style={{ width: "100%", padding: 18, borderRadius: 999, border: "none", background: "#3355b8", color: "#fff", fontSize: 19, fontWeight: 700, cursor: "pointer" }}>Oui, préviens-moi →</button>
              <button type="button" onClick={() => { setExtra("daily_alert", "non"); flow.next(); }} style={{ display: "block", margin: "14px auto 0", background: "none", border: "none", color: "#4b5671", fontSize: 17, cursor: "pointer" }}>Pas pour l&apos;instant</button>
            </div>
          </div>
        )}
      </Page>
    );
  }

  // result
  const count = preview?.count ?? 0;
  return (
    <Page theme={DARK}>
      <Kicker theme={DARK}>{`C'est prêt${data.firstName ? `, ${data.firstName}` : ""}`}</Kicker>
      <Title size={40}>
        <span style={{ color: "#4a8bef" }}>{count.toLocaleString("fr-FR")}</span> offres faites pour toi
      </Title>
      {(preview?.offers ?? []).slice(0, 3).map((o, i) => (
        <div key={i} style={{ background: DARK.card, border: `1.5px solid ${DARK.cardBorder}`, borderRadius: 22, padding: "16px 18px", marginBottom: 12 }}>
          <div style={{ filter: "blur(6px)", userSelect: "none", fontSize: 17, fontWeight: 700 }}>{o.company ?? "Entreprise"}</div>
          <div style={{ color: DARK.muted, fontSize: 15, marginTop: 6 }}>{o.title} · {o.location ?? ""}</div>
        </div>
      ))}
      {count > 3 && <p style={{ textAlign: "center", color: DARK.muted }}>+ {(count - 3).toLocaleString("fr-FR")} autres offres compatibles</p>}
      <Footer theme={DARK} label="Voir mes offres →" onClick={() => { window.location.href = "/premium?source=onboarding_end"; }} />
      <p style={{ textAlign: "center", color: DARK.muted, marginTop: 14 }}>Tu swipes, et on prépare ta candidature</p>
    </Page>
  );
}

