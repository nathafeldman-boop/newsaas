import { stripGenderMark, trimTruncatedTitle } from "./offerTitleParts";

// Intitulé propre et dates des stages scolaires, pour les fiches et leur JobPosting.
const trimEdges = (text: string) => text.replace(/\s{2,}/g, " ").replace(/^[\s\-–,:;/·.]+|[\s\-–,:;/·]+$/g, "");
// « Découverte de », « métiers du » : mots orphelins laissés par une coupure.
const dropDangling = (text: string) => trimEdges(text.replace(/(?:\s+(?:de|du|des|d['’]|en|et|à|au|aux|la|le|les|l['’]|sur|pour|e))+\s*$/i, ""));

// « EMPLOYÉ POLYVALENT » -> « Employé polyvalent » ; sigles conservés.
const ACRONYMS = /^(BTS|BUT|CAP|BP|MBA|RH|IT|QHSE|HSE|CDI|CDD|SAV|BTP|VL|PL|SPL|CVC|MCO|NDRC|GPME|CNC|AESH|AES|ADVF|IDE|SSIAP|IA|PFE|TP)$/;
function softenCaps(text: string): string {
  const letters = text.replace(/[^\p{L}]/gu, "");
  const upper = letters.replace(/[^\p{Lu}]/gu, "").length;
  if (letters.length < 6 || upper / letters.length < 0.6) return text;
  const lowered = text.split(/(\s+|[-/])/).map((word) => (ACRONYMS.test(word) ? word : word.toLowerCase())).join("");
  return lowered.charAt(0).toUpperCase() + lowered.slice(1);
}

/** Intitulé propre : sans H/F, coupure, référence interne ni majuscules. Sert aussi au H1 et au JobPosting. */
export function cleanJobTitle(raw: string): string {
  const whole = stripGenderMark(raw);
  const untruncated = trimTruncatedTitle(whole);
  const kept = untruncated === whole ? whole : dropDangling(untruncated);
  const cleaned = softenCaps(trimEdges(kept.replace(/^\d{4}[.\-]\d+\s+/, "").replace(/\s*(?:#[A-Z]*\d+|\(\d{4,}\))/g, "")));
  return cleaned || raw.trim();
}


const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
/** Période d'un stage 1élève1stage : « 1 semaine disponible, du  1 février 2027 au  5 février 2027 ». */
export function stagePeriod(duration: string | null | undefined): { weeks: number; end: Date; label: string } | null {
  const m = duration?.match(/^(\d+) semaines? disponibles?, du\s+(\d+) (\S+) (\d{4}) au\s+(\d+) (\S+) (\d{4})$/);
  if (!m) return null;
  const endMonth = MONTHS.indexOf(m[6]);
  if (endMonth < 0) return null;
  const day = (n: string) => (n === "1" ? "1er" : n);
  const start = m[4] !== m[7] ? `${day(m[2])} ${m[3]} ${m[4]}` : m[3] !== m[6] ? `${day(m[2])} ${m[3]}` : day(m[2]);
  return { weeks: Number(m[1]), end: new Date(Date.UTC(Number(m[7]), endMonth, Number(m[5]), 22)), label: `du ${start} au ${day(m[5])} ${m[6]} ${m[7]}` };
}
