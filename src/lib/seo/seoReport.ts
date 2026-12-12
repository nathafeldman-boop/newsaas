import type { DayTotals, PageDelta } from "@/lib/seo/seoLoop";

// Retour SEO toutes les 48 h dans la liste de tâches du dashboard (12/12,
// Nathan : « un agent qui me fait des retours sur mon dash tous les 48 h, sans
// bouffer de tokens »). Aucun appel à un modèle : des règles fixes lisent
// Search Console et écrivent une tâche. Fonctions pures, testées.

const short = (page: string) => page.replace(/^https?:\/\/[^/]+/, "").replace(/-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f-]{20,}$/, "") || "/";
const n = (x: number) => Math.round(x).toLocaleString("fr-FR");
const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")} %`;
const sign = (x: number) => (x > 0 ? "+" : x < 0 ? "−" : "");
const sum = (days: DayTotals[], key: "clicks" | "impressions") => days.reduce((s, d) => s + d[key], 0);

export type SeoReport = { title: string; detail: string };

/**
 * days : jours Search Console triés, le dernier (jour en cours, incomplet) est ignoré.
 * rows : pages de la semaine J-9 à J-3 comparée à la précédente (seoLoop.compareWeeks).
 */
export function buildSeoReport(days: DayTotals[], rows: PageDelta[], todayLabel: string): SeoReport {
  const complete = days.slice(0, -1);
  const last3 = complete.slice(-3);
  const prev3 = complete.slice(-6, -3);
  const imp = sum(last3, "impressions");
  const impPrev = sum(prev3, "impressions");
  const clk = sum(last3, "clicks");
  const clkPrev = sum(prev3, "clicks");
  const evol = impPrev > 0 ? (imp - impPrev) / impPrev : null;
  const lines: string[] = [];
  if (last3.length === 3 && prev3.length === 3) {
    lines.push(`3 derniers jours complets : ${n(imp)} impressions (${evol === null ? "—" : `${sign(evol)}${pct(Math.abs(evol))}`} vs les 3 jours d'avant), ${n(clk)} clics (avant ${n(clkPrev)}). Le week-end baisse d'environ 40 % : normal.`);
  } else {
    lines.push("Pas assez de jours complets pour comparer.");
  }

  const losers = [...rows].filter((r) => r.prevClicks - r.clicks >= 3).sort((a, b) => b.prevClicks - b.clicks - (a.prevClicks - a.clicks)).slice(0, 4);
  if (losers.length) lines.push(`Pages qui perdent des clics : ${losers.map((r) => `${short(r.page)} (${r.prevClicks} puis ${r.clicks})`).join(" ; ")}.`);
  const gainers = [...rows].filter((r) => r.clicks - r.prevClicks >= 3).sort((a, b) => b.clicks - b.prevClicks - (a.clicks - a.prevClicks)).slice(0, 4);
  if (gainers.length) lines.push(`Pages qui gagnent : ${gainers.map((r) => `${short(r.page)} (${r.prevClicks} puis ${r.clicks})`).join(" ; ")}.`);
  const striking = [...rows].filter((r) => r.position >= 8 && r.position <= 20 && r.impressions >= 100).sort((a, b) => b.impressions - a.impressions).slice(0, 4);
  if (striking.length) lines.push(`À pousser (position 8 à 20, proches de la page 1) : ${striking.map((r) => `${short(r.page)} (${n(r.impressions)} impr., position ${r.position.toFixed(1).replace(".", ",")})`).join(" ; ")}.`);
  const lowCtr = [...rows].filter((r) => r.impressions >= 200 && r.position <= 10 && r.ctr < 0.02).sort((a, b) => b.impressions - a.impressions).slice(0, 4);
  if (lowCtr.length) lines.push(`Titre à revoir (page 1 mais moins de 2 % de clics) : ${lowCtr.map((r) => `${short(r.page)} (${n(r.impressions)} impr., ${pct(r.ctr)})`).join(" ; ")}.`);
  lines.push("Réponds « lance » à Claude pour qu'il traite ces pages.");

  const title =
    evol === null
      ? `Retour SEO du ${todayLabel}`
      : `Retour SEO du ${todayLabel} : impressions ${sign(evol) || "="}${pct(Math.abs(evol))}`;
  return { title, detail: lines.join("\n") };
}

export const SEO_REPORT_FAILED = (todayLabel: string, reason: string): SeoReport => ({
  title: `Retour SEO du ${todayLabel} : Search Console indisponible`,
  detail: `Le relevé n'a pas pu être lu (${reason.slice(0, 160)}). Vérifie que le compte indexing@… a bien accès à la propriété stageio.fr dans Search Console.`,
});
