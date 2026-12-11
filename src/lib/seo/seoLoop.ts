import { accessToken, type ServiceAccount } from "@/lib/seo/googleIndexing";

// Boucle SEO (5/12, Nathan : « un article qui marche = plus de clics,
// comprendre pourquoi, et hop dans la machine ») : chaque lundi, lit Search
// Console (compte de service de l'Indexing API, propriétaire de la propriété,
// API Search Console activée) et compare la semaine passée à la précédente,
// par page et par type de page. Lecture seule : elle propose, Nathan valide.
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const API = "https://searchconsole.googleapis.com/webmasters/v3";

export type PageRow = { page: string; clicks: number; impressions: number; position: number };
export type PageDelta = PageRow & { type: string; prevClicks: number; prevImpressions: number; ctr: number };

/** Type de page, d'après l'URL : ce qu'on reproduit quand il gagne. */
export function pageType(url: string): string {
  const path = url.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
  const seg = path.split("/").filter(Boolean);
  if (seg.length === 0) return "accueil";
  if (seg[0] === "offres" && seg[1] && /[0-9a-f]{8}-[0-9a-f]{4}/.test(seg[1])) return "fiche offre";
  return seg.length > 1 ? `${seg[0]}/*` : seg[0];
}

export function compareWeeks(current: PageRow[], previous: PageRow[]): PageDelta[] {
  const prev = new Map(previous.map((r) => [r.page, r]));
  return current.map((r) => ({
    ...r,
    type: pageType(r.page),
    prevClicks: prev.get(r.page)?.clicks ?? 0,
    prevImpressions: prev.get(r.page)?.impressions ?? 0,
    ctr: r.impressions ? r.clicks / r.impressions : 0,
  }));
}

export type TypeSummary = { type: string; pages: number; clicks: number; impressions: number; ctr: number; prevClicks: number };
export function summarizeByType(rows: PageDelta[]): TypeSummary[] {
  const by = new Map<string, TypeSummary>();
  for (const r of rows) {
    const s = by.get(r.type) ?? { type: r.type, pages: 0, clicks: 0, impressions: 0, ctr: 0, prevClicks: 0 };
    s.pages += 1;
    s.clicks += r.clicks;
    s.impressions += r.impressions;
    s.prevClicks += r.prevClicks;
    by.set(r.type, s);
  }
  return [...by.values()].map((s) => ({ ...s, ctr: s.impressions ? s.clicks / s.impressions : 0 })).sort((a, b) => b.clicks - a.clicks);
}

async function siteUrl(token: string): Promise<string> {
  const res = await fetch(`${API}/sites`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`Search Console sites HTTP ${res.status} : ${(await res.text()).slice(0, 200)}`);
  const sites = ((await res.json()) as { siteEntry?: { siteUrl: string }[] }).siteEntry ?? [];
  const site = sites.find((s) => s.siteUrl === "sc-domain:stageio.fr") ?? sites.find((s) => s.siteUrl.includes("stageio.fr"));
  if (!site) throw new Error("Search Console : aucune propriété stageio.fr pour ce compte de service.");
  return site.siteUrl;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

async function pages(token: string, site: string, start: Date, end: Date): Promise<PageRow[]> {
  const res = await fetch(`${API}/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ startDate: day(start), endDate: day(end), dimensions: ["page"], rowLimit: 5000 }),
  });
  if (!res.ok) throw new Error(`Search Console query HTTP ${res.status} : ${(await res.text()).slice(0, 200)}`);
  const rows = ((await res.json()) as { rows?: { keys: string[]; clicks: number; impressions: number; position: number }[] }).rows ?? [];
  return rows.map((r) => ({ page: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position }));
}

/** Semaine J-9 à J-3 (Search Console a 2 à 3 jours de retard) contre la précédente. */
export async function weeklyComparison(account: ServiceAccount, now = Date.now()) {
  const token = await accessToken(account, SCOPE);
  const site = await siteUrl(token);
  const d = (n: number) => new Date(now - n * 86_400_000);
  const [current, previous] = await Promise.all([pages(token, site, d(9), d(3)), pages(token, site, d(16), d(10))]);
  const rows = compareWeeks(current, previous);
  return { site, rows, types: summarizeByType(rows) };
}

export type DayTotals = { date: string; clicks: number; impressions: number; position: number };

/**
 * Clics et impressions Google par jour (11/12, Nathan : voir le SEO dans le
 * dashboard). dataState "all" : inclut les données fraîches du jour, encore
 * partielles. Les jours de Search Console sont en heure du Pacifique.
 */
export async function dailyTotals(account: ServiceAccount, days = 8, now = Date.now()): Promise<DayTotals[]> {
  const token = await accessToken(account, SCOPE);
  const site = await siteUrl(token);
  const res = await fetch(`${API}/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      startDate: day(new Date(now - days * 86_400_000)),
      endDate: day(new Date(now + 86_400_000)),
      dimensions: ["date"],
      dataState: "all",
    }),
  });
  if (!res.ok) throw new Error(`Search Console query HTTP ${res.status} : ${(await res.text()).slice(0, 200)}`);
  const rows = ((await res.json()) as { rows?: { keys: string[]; clicks: number; impressions: number; position: number }[] }).rows ?? [];
  return rows.map((r) => ({ date: r.keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position })).sort((a, b) => a.date.localeCompare(b.date));
}
