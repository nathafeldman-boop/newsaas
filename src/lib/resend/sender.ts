// Expéditeur Resend. RESEND_FROM_EMAIL peut être saisi de plusieurs façons dans
// Vercel : « contact@stageio.fr », « Stageio <contact@stageio.fr> », avec un
// point ou des guillemets en trop… Avant, chaque envoi collait « Stageio <…> »
// autour de la valeur brute : avec « Stageio <contact@stageio.fr> », Resend
// refusait l'adresse (422 « Invalid `from` field ») et l'email ne partait pas.
// Constaté le 21/12 : les relances « Tu y étais presque » de 20 personnes qui
// avaient ouvert le paiement ne sont jamais parties. On extrait donc toujours
// l'adresse seule.

const DEFAULT_ADDRESS = "onboarding@resend.dev";

/** L'adresse email seule d'une valeur brute (« Nom <a@b.fr> », « a@b.fr. »…), sinon null. */
export function extractEmailAddress(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const match = raw.match(/[^\s<>"',;]+@[^\s<>"',;]+?(?=[.>\s,;]*(?:>|$))/);
  return match ? match[0] : null;
}

/** « Nom <adresse> » prêt pour le champ `from` de Resend, quel que soit le format de la variable. */
export function fromWithName(name: string, raw: string | null | undefined = process.env.RESEND_FROM_EMAIL): string {
  return `${name} <${extractEmailAddress(raw) ?? DEFAULT_ADDRESS}>`;
}

// Une adresse par type d'email (26/12, Nathan : « faut pas que nos emails
// soient dans l'onglet Promotions »). Gmail classe en partie d'après
// l'expéditeur et demande des adresses séparées pour les promos et le reste
// (support.google.com/a/answer/81126) : avant, une alerte d'offre partait de
// la même adresse que les emails de vente et héritait de leur classement.
// - offres : alertes et suivi de candidatures ;
// - vente : campagnes, promos, relances de paiement ;
// - compte : bienvenue, remboursement, paiement (l'adresse de RESEND_FROM_EMAIL).
// Ces adresses n'ont pas de boîte : les réponses vont à CONTACT_EMAIL (voir client.ts).
export type SenderStream = "offres" | "vente" | "compte";
const STREAMS = {
  offres: { name: "Stageio", local: "offres" },
  vente: { name: "Nathan de Stageio", local: "nathan" },
} as const;

/** Expéditeur d'un type d'email, ou null si RESEND_FROM_EMAIL manque (on n'envoie alors rien). */
export function senderFor(stream: SenderStream, raw: string | null | undefined = process.env.RESEND_FROM_EMAIL): string | null {
  const address = extractEmailAddress(raw);
  if (!address) return null;
  if (stream === "compte") return `Stageio <${address}>`;
  const { name, local } = STREAMS[stream];
  return `${name} <${local}@${address.split("@")[1]}>`;
}

/** Vrai pour une adresse d'envoi sans boîte de réception. */
export function needsReplyTo(from: unknown): boolean {
  const local = typeof from === "string" ? extractEmailAddress(from)?.split("@")[0] : null;
  return Object.values(STREAMS).some((s) => s.local === local);
}
