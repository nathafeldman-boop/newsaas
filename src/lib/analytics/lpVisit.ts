import { createHash } from "node:crypto";
import { BOT_UA_PATTERN } from "@/lib/analytics/logVisit";

// Visites de la page d'accueil (9/12, Nathan : « une personne qui arrive sur
// la LP, c'est une visite […] avant, une personne qui arrivait comptait
// comme 8 visites »). Le compteur d'avant (site_visits) notait chaque
// requête passée par le proxy : préchargements de liens, requêtes en
// parallèle avant que le cookie visiteur existe… Ici, une seule visite par
// personne et par jour : le navigateur envoie un signal une fois la page
// affichée (les robots sans JavaScript n'en envoient pas), et la base
// refuse un 2e signal le même jour pour la même IP, le même navigateur ou le
// même compte (index uniques de lp_visits).

/** Jour à Paris (AAAA-MM-JJ) : une « journée » de visites commence à minuit, heure française. */
export function parisDay(now: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Adresse IP du visiteur, telle que Vercel la transmet (la première de la chaîne). */
export function clientIp(headers: Headers): string | null {
  const raw = headers.get("x-vercel-forwarded-for") ?? headers.get("x-real-ip") ?? headers.get("x-forwarded-for");
  const ip = raw?.split(",")[0]?.trim();
  return ip || null;
}

/** Empreinte de l'IP, salée et différente chaque jour : l'IP elle-même n'est jamais gardée. */
export function ipFingerprint(ip: string, day: string, salt: string): string {
  return createHash("sha256").update(`${salt}|${day}|${ip}`).digest("hex").slice(0, 32);
}

export function isBotUserAgent(userAgent: string | null): boolean {
  return !userAgent || BOT_UA_PATTERN.test(userAgent);
}

/** Hôte d'où vient la personne (google.com, chatgpt.com…), jamais le site lui-même. */
export function referrerHost(referrer: string | null | undefined): string | null {
  if (!referrer) return null;
  try {
    const host = new URL(referrer).hostname.replace(/^www\./, "");
    return host.endsWith("stageio.fr") ? null : host.slice(0, 100);
  } catch {
    return null;
  }
}

export type Device = "mobile" | "tablet" | "desktop";

/** Téléphone, tablette ou ordinateur, d'après le navigateur (10/12). */
export function deviceFromUserAgent(userAgent: string | null): Device {
  const ua = userAgent ?? "";
  if (/iPad|Tablet|PlayBook|Silk|Kindle|(Android(?!.*Mobile))/i.test(ua)) return "tablet";
  if (/Mobi|iPhone|iPod|Android|BlackBerry|Opera Mini|IEMobile/i.test(ua)) return "mobile";
  return "desktop";
}
