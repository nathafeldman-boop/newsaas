// Quota Indexing API : 200 URL/jour pour ~1 200 nouvelles offres. Stages et
// alternances d'abord (cible de Stageio), le reste ensuite. Tri stable : à
// l'intérieur d'un groupe, l'ordre d'arrivée est conservé.
const FIRST = new Set(["stage_scolaire", "stage", "alternance"]);

export function sortByContractPriority<T extends { contract_type: string }>(rows: T[]): T[] {
  return rows
    .map((row, index) => ({ row, index, rank: FIRST.has(row.contract_type) ? 0 : 1 }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(({ row }) => row);
}
