import type { ContractType } from "@/types/database";
import { primaryContract } from "@/lib/premium/painCopy";

// Page des prix, thème « résolution 2027 » (Nathan, 30/12) : on parle à ceux
// qui ont pris pour résolution de trouver. On dit qu'on aide à la tenir,
// jamais que le résultat est garanti (la garantie 1 mois a ses conditions,
// écrites à côté).

const GOAL: Record<ContractType, string> = {
  alternance: "trouver ton alternance",
  stage: "trouver ton stage",
  stage_scolaire: "trouver ton stage",
  cdi: "trouver ton CDI",
  cdd: "trouver ton CDD",
};

/** offers : « 120 offres pour toi à Lyon », ou null si on n'en a pas assez. */
export function newYearCopy(lookingFor: ContractType[] | null | undefined, offers: string | null) {
  return {
    title: `Ta résolution 2027 : ${GOAL[primaryContract(lookingFor)]}.`,
    text: `${offers ? `${offers}. ` : ""}On t'aide à la tenir : ta lettre prête pour chaque offre, tes candidatures suivies au même endroit.`,
    pushTitle: "Ta résolution commence aujourd'hui.",
    pushText: "Une première candidature ce soir, une autre demain. On prépare tes lettres, toi tu gardes ton énergie pour convaincre.",
  };
}
