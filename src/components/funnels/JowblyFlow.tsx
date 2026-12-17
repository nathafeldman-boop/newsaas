"use client";

import { useEffect, useMemo, useState } from "react";
import { SECTORS, TOP_CITIES } from "@/lib/onboarding/options";
import { funnelPreviewAction, type FunnelPreview } from "@/app/onboarding/funnelActions";
import type { ProofData } from "@/components/onboarding/ProofScreens";
import { Footer, Option, Page, Sub, TextField, Title, emptyData, logAnswers, persistFunnelProfile, useFlow, type FlowData, type Theme } from "./kit";

// Funnel « Jowbly » (test des funnels, 16/12 ; copie faite avec l'accord de
// ses créateurs) : mêmes écrans, mêmes questions, même ordre, même style. Les
// chiffres et les offres viennent de notre base ; les promesses sont celles de
// Stageio (voir lib/funnels/plans.ts : mêmes prix, Premium illimité).

const T: Theme = { bg: "linear-gradient(135deg,#e9f7ef 0%,#cfe2ff 38%,#fbd5e8 100%)", text: "#14161c", muted: "#5d6372", card: "rgba(255,255,255,.88)", cardBorder: "rgba(190,200,230,.7)", accent: "#4b8df5", accentText: "#ffffff", selected: "#dcebff", font: "Inter, system-ui, sans-serif" };

const SITUATIONS = ["Premier emploi ou alternance", "En recherche depuis quelque temps", "En poste, envie de changer", "Reconversion", "Reprise après une pause"];
const WEIGHT = ["Je postule et j'ai peu de réponses", "J'y passe trop de temps", "J'ai peur de rater une bonne offre", "Je ne sais pas par où commencer", "Autre"];
const SINCE = ["Moins d'un mois", "Un mois", "Deux mois", "Trois à six mois", "Plus de six mois"];
const OPEN = ["Accessible sans expérience", "Télétravail possible", "Près de chez moi", "Horaires de journée"];
const CONTRACTS = [
  { label: "Alternance", value: "alternance" },
  { label: "CDI", value: "cdi" },
  { label: "CDD", value: "cdd" },
  { label: "Stage", value: "stage" },
  { label: "Intérim", value: "cdd" },
  { label: "Peu importe", value: "any" },
];
const TIMES = [
  { label: "Moins de 5 minutes", min: 4 },
  { label: "Entre 5 et 10 minutes", min: 8 },
  { label: "Entre 10 et 30 minutes", min: 20 },
  { label: "Entre 30 minutes et 1 heure", min: 45 },
  { label: "Plus d'1 heure", min: 70 },
  { label: "Je ne sais pas", min: 8 },
];
const PHASES = ["Ta situation", "Ta recherche", "Tes candidatures"];
const SITUATION_STEPS = ["situation", "weight", "since", "count", "interviews", "recap1", "open", "promise"];
const SEARCH_STEPS = ["domain", "contract", "city", "recap2", "found"];
const ids = ["name", ...SITUATION_STEPS, ...SEARCH_STEPS, "time", "compare", "reassure", "cv", "understood", "pick", "apply", "prepare", "ready", "proof"] as const;

function Phases({ phase }: { phase: number }) {
  return (
    <div style={{ alignSelf: "center", display: "flex", gap: 10, padding: 8, borderRadius: 999, background: "rgba(255,255,255,.7)", border: "1px solid rgba(255,255,255,.9)", marginBottom: 26 }}>
      {PHASES.map((p, i) => (
        <span key={p} style={{ padding: "10px 16px", borderRadius: 999, fontWeight: 700, fontSize: 16, background: i === phase ? "#2b2d33" : "transparent", color: i === phase ? "#fff" : i < phase ? "#22a95a" : "#6c7282" }}>
          {i < phase ? "✓" : i + 1}
          {i === phase ? ` ${p}` : ""}
        </span>
      ))}
    </div>
  );
}

function Assistant({ label = "Stageio" }: { label?: string }) {
  return (
    <div style={{ alignSelf: "center", display: "flex", alignItems: "center", gap: 10, marginBottom: 18, color: "#2e6bd6", fontWeight: 700, fontSize: 17 }}>
      <span style={{ width: 40, height: 40, borderRadius: "50%", background: "linear-gradient(135deg,#4b8df5,#7a5af5)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 800 }}>S</span>
      {label}
    </div>
  );
}

function Wheel({ value, min, max, unit, onChange }: { value: number; min: number; max: number; unit: (n: number) => string; onChange: (n: number) => void }) {
  const around = [-2, -1, 0, 1, 2].map((d) => value + d).filter((n) => n >= min && n <= max);
  return (
    <div style={{ margin: "24px 0", textAlign: "center" }}>
      {around.map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} style={{ display: "flex", justifyContent: "center", alignItems: "baseline", gap: 14, width: "100%", border: "none", cursor: "pointer", padding: n === value ? "14px 0" : "8px 0", margin: "2px 0", borderRadius: 20, background: n === value ? "rgba(0,0,0,.07)" : "transparent", color: n === value ? "#14161c" : "#a9adba", fontSize: n === value ? 56 : 34, fontWeight: 800 }}>
          {n}
          {n === value && <span style={{ fontSize: 22, fontWeight: 600 }}>{unit(n)}</span>}
        </button>
      ))}
    </div>
  );
}

export function JowblyFlow({ userId, firstName, proof, trustCount }: { userId: string; firstName: string | null; proof: ProofData; trustCount: number }) {
  const [data, setData] = useState<FlowData>(() => ({ ...emptyData(), firstName: firstName ?? "" }));
  const flow = useFlow(userId, "jowbly", ids);
  const [apps, setApps] = useState(10);
  const [interviews, setInterviews] = useState(0);
  const [minutes, setMinutes] = useState(8);
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<FunnelPreview | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<FlowData>) => setData((d) => ({ ...d, ...patch }));
  const setExtra = (k: string, v: string | string[] | number) => setData((d) => ({ ...d, extra: { ...d.extra, [k]: v } }));
  const phase = SITUATION_STEPS.includes(flow.id) || flow.id === "name" ? 0 : SEARCH_STEPS.includes(flow.id) || flow.id === "time" ? 1 : 2;
  const domain = (data.extra.domain as string) ?? "";
  const contract = (data.extra.contract as string) ?? "";

  const contractsForSearch = useMemo(() => (contract === "any" || !contract ? ["alternance", "cdi", "cdd", "stage"] : [contract]), [contract]);

  useEffect(() => {
    if (flow.id !== "found" || preview) return;
    void funnelPreviewAction({ contracts: contractsForSearch, jobs: domain && domain !== "Pas de domaine particulier" ? [domain.split(" ")[0]] : [], city: data.cities[0] ?? "" })
      .then(setPreview)
      .catch(() => setPreview({ count: 0, offers: [] }));
  }, [flow.id, preview, contractsForSearch, domain, data.cities]);

  async function finish() {
    setSaving(true);
    logAnswers(userId, { ...data.extra, apps_sent: apps, interviews, apply_minutes: minutes, picked });
    const saved = await persistFunnelProfile(userId, { ...data, contracts: contractsForSearch.length === 1 ? contractsForSearch : data.contracts, jobs: domain ? [domain] : [] });
    if (!saved.ok) {
      setError(saved.error);
      setSaving(false);
      return;
    }
    window.location.href = "/premium?source=onboarding_end";
  }

  const found = preview?.count ?? 0;
  const solo = found * minutes;
  const hhmm = (m: number) => `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;

  const screen = (children: React.ReactNode, footer?: React.ReactNode, withPhases = true, withAssistant = true) => (
    <Page theme={T}>
      {withPhases && <Phases phase={phase} />}
      {withAssistant && <Assistant />}
      {children}
      {footer}
    </Page>
  );
  const choose = (value: string, store: (v: string) => void) => () => {
    store(value);
    setTimeout(flow.next, 200);
  };
  const next = (label = "Continuer", disabled = false) => <Footer theme={T} label={label} onClick={flow.next} disabled={disabled} onBack={flow.index > 0 ? flow.back : undefined} />;

  switch (flow.id) {
    case "name":
      return (
        <Page theme={T} center>
          <Phases phase={0} />
          <div style={{ alignSelf: "center", width: 120, height: 120, borderRadius: "50%", background: "linear-gradient(135deg,#4b8df5,#7a5af5)", color: "#fff", fontSize: 56, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>S</div>
          <Assistant label="Stageio" />
          <Title size={38}>Salut, moi c&apos;est Stageio. Comment je t&apos;appelle ?</Title>
          <TextField theme={T} value={data.firstName} onChange={(v) => set({ firstName: v })} placeholder="Ton prénom" onEnter={() => data.firstName.trim() && flow.next()} />
          <Footer theme={T} label="Continuer" onClick={flow.next} disabled={!data.firstName.trim()} />
        </Page>
      );
    case "situation":
      return screen(
        <>
          <Title size={36}>{data.firstName}, où en es-tu aujourd&apos;hui ?</Title>
          {SITUATIONS.map((s, i) => <Option key={s} theme={T} number={i + 1} label={s} selected={data.extra.situation === s} onClick={choose(s, (v) => setExtra("situation", v))} />)}
        </>,
        next("Continuer", !data.extra.situation),
      );
    case "weight":
      return screen(
        <>
          <Title size={36}>Qu&apos;est-ce qui te pèse le plus dans ta recherche ?</Title>
          {WEIGHT.map((s, i) => <Option key={s} theme={T} number={i + 1} label={s} selected={data.extra.weight === s} onClick={choose(s, (v) => setExtra("weight", v))} />)}
        </>,
        next("Continuer", !data.extra.weight),
      );
    case "since":
      return screen(
        <>
          <Title size={36}>Depuis quand tu cherches ?</Title>
          {SINCE.map((s, i) => <Option key={s} theme={T} number={i + 1} label={s} selected={data.extra.since === s} onClick={choose(s, (v) => setExtra("since", v))} />)}
        </>,
        next("Continuer", !data.extra.since),
      );
    case "count":
      return screen(
        <>
          <Title size={34}>Sur cette période, combien de candidatures as-tu envoyées ?</Title>
          <Sub theme={T}>Même une estimation suffit.</Sub>
          <Wheel value={apps} min={0} max={200} unit={(n) => (n > 1 ? "candidatures" : "candidature")} onChange={setApps} />
        </>,
        next(),
      );
    case "interviews":
      return screen(
        <>
          <Title size={34}>Combien ont débouché sur un entretien ?</Title>
          <Wheel value={interviews} min={0} max={Math.max(apps, 0)} unit={(n) => (n > 1 ? "entretiens" : "entretien")} onChange={setInterviews} />
        </>,
        next(),
      );
    case "recap1":
      return screen(
        <>
          <Title size={36}>{apps} candidatures{data.extra.since ? ` (${String(data.extra.since).toLowerCase()})` : ""}. {interviews} entretien{interviews > 1 ? "s" : ""}.</Title>
          <div style={{ background: T.card, borderRadius: 28, padding: 22, margin: "10px 0 20px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {Array.from({ length: Math.min(apps, 60) }).map((_, i) => <span key={i} style={{ width: 22, height: 22, borderRadius: "50%", background: i < interviews ? "#22a95a" : "#d4dae6" }} />)}
            </div>
            <div style={{ display: "flex", gap: 24, marginTop: 16, color: T.muted }}><span>● Une candidature</span><span style={{ color: "#22a95a" }}>● Un entretien</span></div>
          </div>
        </>,
        next(),
      );
    case "open":
      return screen(
        <>
          <Title size={36}>Qu&apos;est-ce qui te ferait ouvrir une annonce tout de suite ?</Title>
          {OPEN.map((s, i) => <Option key={s} theme={T} number={i + 1} label={s} selected={data.extra.open === s} onClick={choose(s, (v) => setExtra("open", v))} />)}
        </>,
        next("Continuer", !data.extra.open),
      );
    case "promise":
      return screen(
        <>
          <Title size={36}>À partir d&apos;aujourd&apos;hui, tu ne cherches plus seul.</Title>
          <Sub theme={T}>Je vais t&apos;aider à mettre toutes les chances de ton côté, sans que tu aies à y passer tes journées.</Sub>
        </>,
        next(),
      );
    case "domain": {
      const q = query.trim().toLowerCase();
      const list = ["Pas de domaine particulier", ...SECTOR_LABELS].filter((d) => !q || d.toLowerCase().includes(q));
      return screen(
        <>
          <Title size={36}>Quel job tu veux décrocher ?</Title>
          <TextField theme={T} value={query} onChange={setQuery} placeholder="Cherche un métier ou un domaine" />
          <div style={{ maxHeight: 360, overflowY: "auto", textAlign: "center" }}>
            {list.map((d) => (
              <button key={d} type="button" onClick={() => { setExtra("domain", d); setTimeout(flow.next, 200); }} style={{ display: "inline-block", margin: 5, padding: "12px 18px", borderRadius: 999, border: `1.5px ${d === "Pas de domaine particulier" ? "dashed" : "solid"} ${domain === d ? T.accent : T.cardBorder}`, background: domain === d ? T.selected : T.card, fontSize: 17, fontWeight: 600, cursor: "pointer" }}>{d}</button>
            ))}
          </div>
        </>,
        next("Continuer", !domain),
      );
    }
    case "contract":
      return screen(
        <>
          <Title size={36}>Quel contrat te conviendrait ?</Title>
          {CONTRACTS.map((c, i) => <Option key={c.label} theme={T} number={i + 1} label={c.label} selected={contract === c.value && data.extra.contract_label === c.label} onClick={() => { setExtra("contract", c.value); setExtra("contract_label", c.label); set({ contracts: c.value === "any" ? [] : [c.value] }); setTimeout(flow.next, 200); }} />)}
        </>,
        next("Continuer", !contract),
      );
    case "city":
      return screen(
        <>
          <Title size={38}>Où veux-tu travailler ?</Title>
          <TextField theme={T} value={query} onChange={setQuery} placeholder="Une ville, ex. Lyon" onEnter={() => { if (query.trim()) { set({ cities: [query.trim()] }); setQuery(""); } }} />
          <div style={{ textAlign: "center" }}>
            {data.cities[0] && <span style={{ display: "inline-block", margin: 5, padding: "12px 18px", borderRadius: 999, background: T.selected, border: `1.5px solid ${T.accent}`, fontWeight: 700 }}>{data.cities[0]} ✕</span>}
            {TOP_CITIES.slice(0, 10).filter((c) => c !== data.cities[0]).map((c) => <button key={c} type="button" onClick={() => set({ cities: [c] })} style={{ margin: 5, padding: "12px 18px", borderRadius: 999, border: `1.5px solid ${T.cardBorder}`, background: T.card, fontSize: 17, fontWeight: 600, cursor: "pointer" }}>{c}</button>)}
          </div>
        </>,
        <Footer theme={T} label="Continuer" onClick={() => { if (query.trim() && data.cities.length === 0) set({ cities: [query.trim()] }); setQuery(""); flow.next(); }} disabled={data.cities.length === 0 && !query.trim()} onBack={flow.back} />,
      );
    case "recap2":
      return screen(
        <>
          <Title size={38}>Ta recherche</Title>
          <div style={{ background: T.card, borderRadius: 28, padding: "6px 22px" }}>
            {[["Métier", domain, "domain"], ["Contrat", String(data.extra.contract_label ?? ""), "contract"], ["Ville", data.cities[0] ?? "", "city"], ["Sans compromis", String(data.extra.open ?? ""), "open"]].map(([k, v, target]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 0", borderBottom: "1px solid #e5e8f0" }}>
                <div><div style={{ fontSize: 14, letterSpacing: "0.1em", textTransform: "uppercase", color: T.muted, fontWeight: 700 }}>{k}</div><div style={{ fontSize: 20, fontWeight: 600 }}>{v}</div></div>
                <button type="button" onClick={() => flow.goTo(target)} style={{ background: "none", border: "none", color: "#2e6bd6", fontSize: 18, cursor: "pointer" }}>Modifier</button>
              </div>
            ))}
          </div>
        </>,
        next("Voir les offres"),
      );
    case "found":
      return screen(
        <>
          <Title size={38}><span style={{ color: "#2e6bd6" }}>{found.toLocaleString("fr-FR")}</span> annonces correspondent à tes critères.</Title>
          <Sub theme={T}>Pour t&apos;éviter de les lire une par une, je vais comparer ce que les employeurs recherchent avec ce que tu sais déjà faire.</Sub>
          {(preview?.offers ?? []).map((o, i) => (
            <div key={i} style={{ background: T.card, borderRadius: 24, padding: "16px 20px", marginBottom: 12 }}>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{o.title}</div>
              <div style={{ color: T.muted, marginTop: 4 }}>{o.company ?? ""}{o.location ? ` · ${o.location}` : ""}</div>
            </div>
          ))}
        </>,
        next("Continuer"),
      );
    case "time":
      return screen(
        <>
          <Title size={34}>Combien de temps tu prends pour postuler à une offre, en moyenne ?</Title>
          {TIMES.map((t, i) => <Option key={t.label} theme={T} number={i + 1} label={t.label} selected={data.extra.time === t.label} onClick={choose(t.label, (v) => { setExtra("time", v); setMinutes(t.min); })} />)}
        </>,
        next("Continuer", !data.extra.time),
      );
    case "compare":
      return screen(
        <>
          <Title size={38}>Si tu postulais à toutes...</Title>
          <div style={{ background: T.card, borderRadius: 30, padding: 24 }}>
            <div style={{ color: "#e5434d", fontSize: 44, fontWeight: 800 }}>{hhmm(solo)}</div>
            <div style={{ height: 180, margin: "14px 0", background: "linear-gradient(180deg,#ff8a8a,#ee4a4a)", borderRadius: 16, width: "46%" }} />
            <div style={{ fontWeight: 800, fontSize: 19 }}>Toi, seul</div>
            <div style={{ color: T.muted }}>{found.toLocaleString("fr-FR")} candidatures × {minutes} min</div>
            <div style={{ marginTop: 20, padding: "14px 16px", borderRadius: 18, background: "#e7f7ee", color: "#12804a", fontWeight: 700 }}>Avec Stageio : un swipe par candidature, CV et lettre déjà prêts.</div>
          </div>
        </>,
        next(),
      );
    case "reassure":
      return screen(
        <>
          <Title size={38}>T&apos;inquiète, Stageio est là pour toi.</Title>
          {["Il trie les offres pour toi", "Il prépare ton CV et ta lettre pour chaque offre", "Tu candidates en un swipe"].map((t) => (
            <div key={t} style={{ display: "flex", alignItems: "center", gap: 16, background: T.card, borderRadius: 26, padding: "20px 22px", marginBottom: 14, fontSize: 20, fontWeight: 700 }}>
              <span style={{ width: 48, height: 48, borderRadius: "50%", background: "#22a95a", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24 }}>✓</span>{t}
            </div>
          ))}
          <p style={{ textAlign: "center", fontSize: 24, fontWeight: 800, margin: "22px 0 0" }}>Tu veux essayer pour toi ?</p>
        </>,
        <Footer theme={T} label="Oui !" onClick={flow.next} onBack={flow.back} />,
      );
    case "cv":
      return screen(
        <>
          <Title size={36}>Parfait, on commence par ton CV alors.</Title>
          <Sub theme={T}>Je m&apos;en servirai pour repérer les offres où ton expérience peut faire la différence.</Sub>
          <label style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, minHeight: 300, borderRadius: 40, border: "3px dashed #9bbcf1", background: "rgba(255,255,255,.6)", cursor: "pointer" }}>
            <span style={{ width: 96, height: 96, borderRadius: "50%", background: T.accent, color: "#fff", fontSize: 48, display: "flex", alignItems: "center", justifyContent: "center" }}>↑</span>
            <span style={{ fontSize: 24, fontWeight: 800 }}>{data.cvFile ? data.cvFile.name : "Importer mon CV"}</span>
            <input type="file" accept=".pdf,.doc,.docx" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0] ?? null; set({ cvFile: f }); if (f) setTimeout(flow.next, 300); }} />
          </label>
          <button type="button" onClick={() => { setExtra("cv", "aucun"); flow.next(); }} style={{ background: "none", border: "none", color: "#2e6bd6", fontSize: 18, margin: "16px auto 0", cursor: "pointer" }}>Je n&apos;ai pas de CV</button>
        </>,
        null,
      );
    case "understood":
      return screen(
        <>
          <Title size={38}>Voilà ce que j&apos;ai compris.</Title>
          <div style={{ background: T.card, borderRadius: 30, padding: "20px 22px", display: "flex", justifyContent: "space-between", fontSize: 19 }}>
            <span style={{ color: T.muted }}>Dernier poste</span><b>{data.cvFile ? "À partir de ton CV" : "Pas encore"}</b>
          </div>
        </>,
        next(),
      );
    case "pick":
      return screen(
        <>
          <Title size={36}>Quelles offres t&apos;intéressent ?</Title>
          <Sub theme={T}>Aperçu de {Math.min(5, preview?.offers.length ?? 0)} sur {found.toLocaleString("fr-FR")}</Sub>
          {(preview?.offers ?? []).map((o, i) => (
            <button key={i} type="button" onClick={() => setPicked((p) => (p.includes(o.title) ? p.filter((x) => x !== o.title) : [...p, o.title]))} style={{ display: "flex", alignItems: "center", gap: 14, width: "100%", textAlign: "left", background: T.card, borderRadius: 26, padding: "18px 20px", marginBottom: 14, border: `1.5px solid ${picked.includes(o.title) ? T.accent : "transparent"}`, cursor: "pointer" }}>
              <span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 20, fontWeight: 800 }}>{o.title}</span><span style={{ color: T.muted }}>{o.company ?? ""}{o.location ? ` · ${o.location}` : ""}</span></span>
              <span style={{ width: 40, height: 40, borderRadius: "50%", border: `2px solid ${picked.includes(o.title) ? T.accent : "#c9cfdd"}`, background: picked.includes(o.title) ? T.accent : "transparent", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>{picked.includes(o.title) ? "✓" : ""}</span>
            </button>
          ))}
        </>,
        next("Continuer", picked.length === 0),
      );
    case "apply": {
      const offer = preview?.offers.find((o) => picked.includes(o.title)) ?? preview?.offers[0];
      return screen(
        <>
          <Title size={38}>Postule à ton offre.</Title>
          <Sub theme={T}>Touche « Postuler » : je prépare ta candidature.</Sub>
          <div style={{ display: "flex", gap: 16, alignItems: "center", background: T.card, borderRadius: 30, padding: 18 }}>
            <div style={{ width: 120, height: 160, borderRadius: 12, background: "#fff", border: "1px solid #dfe3ee" }} />
            <div><div style={{ fontSize: 22, fontWeight: 800 }}>{offer?.title}</div><div style={{ color: T.muted, margin: "6px 0 14px" }}>{offer?.company ?? ""}{offer?.location ? ` · ${offer.location}` : ""}</div><button type="button" onClick={flow.next} style={{ padding: "12px 26px", borderRadius: 999, border: "none", background: T.accent, color: "#fff", fontWeight: 800, fontSize: 18, cursor: "pointer" }}>Postuler</button></div>
          </div>
        </>,
        null,
      );
    }
    case "prepare":
      return <Prepare onDone={flow.next} />;
    case "ready":
      return screen(
        <Title size={38}>Tu es prêt à les envoyer avec Stageio pour postuler dès maintenant ?</Title>,
        <Footer theme={T} label="Oui !" onClick={flow.next} onBack={flow.back} />,
        false,
      );
    default: {
      const stats = proof.reviewStats;
      return screen(
        <>
          <Title size={38}>Passe à la vitesse supérieure</Title>
          <Sub theme={T}>{trustCount > 0 ? `Comme ${trustCount.toLocaleString("fr-FR")} personnes sur Stageio.` : "Rejoins Stageio."}</Sub>
          {stats.count > 0 && stats.average ? <div style={{ alignSelf: "center", padding: "10px 22px", borderRadius: 999, background: "#fff", fontWeight: 800, margin: "0 0 18px" }}>Moyenne ★ {stats.average.toFixed(1).replace(".", ",")}/5</div> : null}
          {proof.testimonials.slice(0, 3).map((t, i) => (
            <div key={i} style={{ background: T.card, borderRadius: 26, padding: "18px 20px", marginBottom: 12 }}>
              <div style={{ fontWeight: 800 }}>{t.author} <span style={{ color: "#f5b301" }}>{"★".repeat(Math.round(t.rating))}</span></div>
              <div style={{ marginTop: 6, fontSize: 17, lineHeight: 1.45 }}>« {t.quote} »</div>
            </div>
          ))}
          {error && <p style={{ color: "#c0392b" }}>Ton profil n&apos;a pas pu être enregistré ({error}).</p>}
        </>,
        <Footer theme={T} label={saving ? "Un instant..." : "Continuer"} onClick={() => void finish()} disabled={saving} onBack={flow.back} />,
      );
    }
  }
}

function Prepare({ onDone }: { onDone: () => void }) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setPct((p) => Math.min(p + 12, 100)), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (pct >= 100) {
      const t = setTimeout(onDone, 500);
      return () => clearTimeout(t);
    }
  }, [pct, onDone]);
  return (
    <Page theme={T} center>
      <Title size={38}>On prépare ta candidature...</Title>
      <Sub theme={T}>Tu pourras la modifier juste après.</Sub>
      <div style={{ background: T.card, borderRadius: 30, padding: 24 }}>
        <div style={{ color: "#2e6bd6", fontWeight: 800, fontSize: 20, marginBottom: 10 }}>Prêt à envoyer</div>
        <div style={{ height: 10, borderRadius: 10, background: "#dfe7f7" }}><div style={{ width: `${pct}%`, height: "100%", borderRadius: 10, background: "#4b8df5", transition: "width .25s" }} /></div>
      </div>
    </Page>
  );
}

const SECTOR_LABELS: string[] = [...SECTORS].slice(0, 24);
