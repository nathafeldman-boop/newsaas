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
