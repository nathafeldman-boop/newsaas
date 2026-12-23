// Test A/B des funnels d'inscription (16/12, Nathan : « 25 % le funnel de
// stageia.app, 25 % celui de jowbly.com, 25 % le funnel actuel, 25 % celui
// du 31 octobre », 2 semaines, avec l'accord des créateurs des deux apps).
// Groupe tiré de l'identifiant du compte (uuid aléatoire) : stable, sans
// cookie ni colonne. On lit les caractères 3 et 4 (indices 2 et 3), donc
// indépendant des autres tests (prix : 1er octet, fenêtre intégrée : dernier).
// Seuls les comptes créés après FUNNEL_AB_START entrent dans le test.

export type FunnelGroup = "current" | "oct31" | "stageia" | "jowbly";

export const FUNNEL_GROUPS: readonly FunnelGroup[] = ["current", "oct31", "stageia", "jowbly"];

// Lancé le 16/12 (Nathan : « lance le test des funnels »), pour 2 semaines.
export const FUNNEL_AB_START = "2026-12-16T15:30:00Z";
export const FUNNEL_AB_END = "2026-12-30T15:30:00Z";

export const FUNNEL_LABELS: Record<FunnelGroup, string> = {
  current: "Funnel actuel",
  oct31: "Funnel du 31 octobre",
  stageia: "Funnel Stageia (retiré le 21/12)",
  jowbly: "Funnel Jowbly (retiré le 21/12)",
};

// 21/12 (Nathan : « garde les 2 funnels les plus concluants ») : Jowbly (0 onboarding fini sur 12)
// et Stageia (4 sur 8, 0 payant) sont retirés. Les comptes qui y étaient tirés voient désormais
// un des deux funnels gardés. Le tirage brut (funnelGroupOf) reste inchangé pour les stats.
const RETIRED: Partial<Record<FunnelGroup, FunnelGroup>> = { jowbly: "oct31", stageia: "current" };

// Mise en ligne du retrait : les comptes créés avant ont bien vu Stageia ou Jowbly.
export const FUNNEL_RETIRED_AT = "2026-12-21T12:25:00Z";

/** Groupe d'un compte, sans tenir compte des dates. */
export function funnelGroupOf(userId: string): FunnelGroup {
  const n = parseInt(userId.replace(/-/g, "").slice(2, 4), 16);
  return FUNNEL_GROUPS[Number.isFinite(n) ? n % 4 : 0];
}

/** Groupe vu par ce compte : « current » pour les comptes hors période. */
export function funnelGroup(userId: string, createdAt: string | null | undefined, now: number = Date.now()): FunnelGroup {
  if (!createdAt || createdAt < FUNNEL_AB_START) return "current";
  // Après la fin, les nouveaux comptes reviennent au funnel actuel ; ceux déjà
  // inscrits pendant le test gardent le leur (le groupe ne change pas en route).
  if (createdAt >= FUNNEL_AB_END || now >= Date.parse(FUNNEL_AB_END) + 30 * 86_400_000) return "current";
  const raw = funnelGroupOf(userId);
  return RETIRED[raw] ?? raw;
}

/** Funnel réellement vu à l'inscription, pour les stats : tient compte du retrait du 21/12. */
export function funnelSeen(userId: string, createdAt: string | null | undefined): FunnelGroup {
  if (!createdAt || Date.parse(createdAt) < Date.parse(FUNNEL_AB_START) || Date.parse(createdAt) >= Date.parse(FUNNEL_AB_END)) return "current";
  const raw = funnelGroupOf(userId);
  return Date.parse(createdAt) < Date.parse(FUNNEL_RETIRED_AT) ? raw : (RETIRED[raw] ?? raw);
}

/** Nom du funnel d'un compte pour l'admin : « Avant le test » pour les comptes créés avant FUNNEL_AB_START. */
export function funnelNameFor(userId: string, createdAt: string | null | undefined): string {
  if (!createdAt || createdAt < FUNNEL_AB_START) return "Avant le test";
  return FUNNEL_LABELS[funnelSeen(userId, createdAt)];
}
