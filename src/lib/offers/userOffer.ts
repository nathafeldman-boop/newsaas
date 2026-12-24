import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ContractType, Database, Offer } from "@/types/database";

// Offre ajoutée par un utilisateur (24/12, Nathan : « il copie-colle le lien
// et ça part »). Elle vit dans « offers » pour profiter de la lettre, du
// suivi et de l'envoi, mais reste privée : is_active = false (invisible pour
// tous via la RLS, le deck, Google) et external_id = « user:<compte>:… ».

const PREFIX = "user:";
type OwnerFields = Pick<Offer, "source" | "external_id">;

export function userOfferPrefix(userId: string): string {
  return `${PREFIX}${userId}:`;
}

export function userOfferExternalId(userId: string, key: string): string {
  return userOfferPrefix(userId) + createHash("sha256").update(key).digest("hex").slice(0, 32);
}

export function isUserOffer(offer: OwnerFields): boolean {
  return offer.source === "manuel" && !!offer.external_id?.startsWith(PREFIX);
}

/** Offre publique, ou ajoutée par ce compte. Les offres des autres comptes n'existent pas pour lui. */
export function canReadOffer(offer: OwnerFields, userId: string | null | undefined): boolean {
  return !isUserOffer(offer) || (!!userId && offer.external_id!.startsWith(userOfferPrefix(userId)));
}

/** Offre active (RLS), sinon offre ajoutée par ce compte. */
export async function readableOffer(supabase: SupabaseClient<Database>, userId: string, offerId: string): Promise<Offer | null> {
  const { data: live } = await supabase.from("offers").select("*").eq("id", offerId).maybeSingle();
  if (live) return live;
  const { data } = await createAdminClient().from("offers").select("*").eq("id", offerId).eq("source", "manuel").maybeSingle();
  return data && isUserOffer(data) && canReadOffer(data, userId) ? { ...data, is_active: true } : null;
}

export type OfferDraft = { title: string; company: string; location: string; contractType: ContractType | null; description: string };

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", rsquo: "’" };
function decode(text: string): string {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, code: string) => {
    if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? all;
    const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all;
  });
}

export function plainText(html: string): string {
  const spaced = decode(html)
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/li|\/h\d|\/div)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return decode(spaced).replace(/[ \t\r\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function guessContract(text: string): ContractType | null {
  if (/altern|apprenti|contrat pro/i.test(text)) return "alternance";
  if (/\bstag(e|iaire)s?\b|INTERN\b/i.test(text)) return "stage";
  if (/\bcdd\b|dur[ée]e d[ée]termin[ée]e|TEMPORARY/i.test(text)) return "cdd";
  if (/\bcdi\b|dur[ée]e ind[ée]termin[ée]e/i.test(text)) return "cdi";
  return null;
}

type Json = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const first = (v: unknown): unknown => (Array.isArray(v) ? v[0] : v);

function findJobPosting(node: unknown, depth = 0): Json | null {
  if (!node || typeof node !== "object" || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findJobPosting(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const obj = node as Json;
  if ([obj["@type"]].flat().includes("JobPosting")) return obj;
  return findJobPosting(obj["@graph"], depth + 1);
}

/** Lit une page d'annonce : données JobPosting d'abord, sinon titre de la page. Rien n'est inventé : un champ inconnu reste vide. */
export function parseJobPage(html: string): OfferDraft {
  const draft: OfferDraft = { title: "", company: "", location: "", contractType: null, description: "" };
  for (const [, raw] of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let job: Json | null = null;
    try {
      job = findJobPosting(JSON.parse(raw));
    } catch {
      continue;
    }
    if (!job) continue;
    const org = first(job.hiringOrganization);
    const address = (first(job.jobLocation) as Json | undefined)?.address as Json | string | undefined;
    draft.title = plainText(str(job.title));
    draft.company = plainText(typeof org === "string" ? org : str((org as Json | undefined)?.name));
    draft.location = plainText(typeof address === "string" ? address : str(address?.addressLocality));
    draft.description = plainText(str(job.description));
    draft.contractType = guessContract(`${draft.title} ${[job.employmentType].flat().map(str).join(" ")}`) ?? guessContract(draft.description.slice(0, 600));
    break;
  }
  if (!draft.title) {
    const og = html.match(/<meta[^>]+property=["']og:title["'][^>]*content=(["'])([\s\S]*?)\1/i)?.[2] ?? html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
    draft.title = plainText(og).split(/\s+[|·–—]\s+/)[0];
    draft.contractType = guessContract(plainText(og));
  }
  return clampDraft(draft);
}

export function clampDraft(d: OfferDraft): OfferDraft {
  const line = (s: string, n: number) => s.replace(/\s+/g, " ").trim().slice(0, n);
  return { title: line(d.title, 140), company: line(d.company, 100), location: line(d.location, 80), contractType: d.contractType, description: d.description.trim().slice(0, 8000) };
}
