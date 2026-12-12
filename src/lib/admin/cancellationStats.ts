// Motifs d'annulation : une réponse par personne (12/12). Un compte a rempli
// le questionnaire 99 fois en une semaine (28/09 au 05/10) : sans dédoublonnage,
// « J'ai trouvé mon alternance » passait de 3 personnes à 27 sur le tableau.
export type CancellationRow = { user_id: string; reason: string; created_at: string };

/** Garde la réponse la plus récente de chaque personne. */
export function latestPerUser<T extends CancellationRow>(rows: readonly T[]): T[] {
  const latest = new Map<string, T>();
  for (const row of rows) {
    const seen = latest.get(row.user_id);
    if (!seen || row.created_at > seen.created_at) latest.set(row.user_id, row);
  }
  return [...latest.values()];
}

export function countReasons(rows: readonly { reason: string }[]): { reason: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const r of rows) counts.set(r.reason, (counts.get(r.reason) ?? 0) + 1);
  return [...counts.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
}
