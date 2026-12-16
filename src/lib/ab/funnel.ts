// Test A/B des funnels d'inscription (16/12, Nathan : « 25 % le funnel de
// stageia.app, 25 % celui de jowbly.com, 25 % le funnel actuel, 25 % celui
// du 31 octobre », 2 semaines, avec l'accord des créateurs des deux apps).
// Groupe tiré de l'identifiant du compte (uuid aléatoire) : stable, sans
// cookie ni colonne. On lit les caractères 3 et 4 (indices 2 et 3), donc
// indépendant des autres tests (prix : 1er octet, fenêtre intégrée : dernier).
// Seuls les comptes créés après FUNNEL_AB_START entrent dans le test.

export type FunnelGroup = "current" | "oct31" | "stageia" | "jowbly";

export const FUNNEL_GROUPS: readonly FunnelGroup[] = ["current", "oct31", "stageia", "jowbly"];

// À régler le jour du lancement, quand les 4 funnels sont en ligne : date placeholder,
// le test n'a pas encore commencé et tous les comptes ont le funnel actuel.
export const FUNNEL_AB_START = "2027-06-01T00:00:00Z";
export const FUNNEL_AB_END = "2027-06-15T00:00:00Z";

export const FUNNEL_LABELS: Record<FunnelGroup, string> = {
  current: "Funnel actuel",
  oct31: "Funnel du 31 octobre",
  stageia: "Funnel Stageia",
  jowbly: "Funnel Jowbly",
};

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
  return funnelGroupOf(userId);
}
