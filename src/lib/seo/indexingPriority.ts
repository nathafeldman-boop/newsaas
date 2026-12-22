import { normalizeTitle } from "@/lib/seo/metiers";

// Quota Indexing API : 200 URL/jour au plus pour ~1 000 nouvelles offres
// éligibles. Dans l'ordre : alternances et stages (cible de Stageio), leurs
// doublons, stages scolaires, puis CDI/CDD.
// Doublon = même entreprise et même intitulé, souvent une annonce par lieu :
// 4 alternances sur 10 au 22/12. Ils passent après, pour ne pas prendre la
// place d'une offre différente ; le sitemap les fait découvrir quand même.
// Tri stable : à rang égal, l'ordre d'arrivée est conservé.
const TARGET = new Set(["stage", "alternance"]);

type Row = { contract_type: string; company: string; title: string };

export function sortByContractPriority<T extends Row>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows
    .map((row, index) => {
      if (!TARGET.has(row.contract_type)) return { row, index, rank: row.contract_type === "stage_scolaire" ? 2 : 3 };
      const key = `${row.contract_type}|${row.company.trim().toLowerCase()}|${normalizeTitle(row.title)}`;
      const rank = seen.has(key) ? 1 : 0;
      seen.add(key);
      return { row, index, rank };
    })
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ row }) => row);
}
