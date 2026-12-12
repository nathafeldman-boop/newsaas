import { Insufficient, Kpi, KpiGrid, Section } from "@/components/admin/cockpit/Kpi";
import { euros, int, pct } from "@/lib/admin/cockpit/format";
import { readServiceAccount } from "@/lib/seo/googleIndexing";
import { dailyTotals, type DayTotals } from "@/lib/seo/seoLoop";

// Bandeau « Aujourd'hui : argent et Google » (11/12, Nathan : « pas juste
// l'objectif quotidien, mais combien on a fait d'argent, d'impressions et de
// clics sur le SEO, vu que c'est le premier canal d'acquisition »).
const vs = (cur: number, prev: number, f: (n: number) => string) => `hier ${f(prev)}${prev ? ` · ${cur >= prev ? "+" : "−"}${f(Math.abs(cur - prev))}` : ""}`;

export async function TodayMoneySeo({ todayCents, todayPayments, yesterdayCents }: { todayCents: number; todayPayments: number; yesterdayCents: number }) {
  let gsc: DayTotals[] | null = null;
  let gscError: string | null = null;
  try {
    const account = readServiceAccount();
    if (!account) gscError = "Search Console non connecté (variable GOOGLE_INDEXING_SERVICE_ACCOUNT absente).";
    else gsc = await dailyTotals(account);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "erreur";
    // 12/12 : compte de service pas encore ajouté à la propriété. Son adresse
    // (publique, ce n'est pas un secret) s'affiche pour l'ajouter dans Search
    // Console > Paramètres > Utilisateurs et autorisations.
    const email = (() => {
      try {
        return readServiceAccount()?.client_email ?? null;
      } catch {
        return null;
      }
    })();
    gscError = /aucune propriété/.test(msg) && email
      ? `Search Console : ajoute ${email} comme utilisateur (accès restreint suffit) dans Search Console > Paramètres > Utilisateurs et autorisations, propriété stageio.fr.`
      : `Search Console indisponible : ${msg.slice(0, 160)}`;
    console.error("TodayMoneySeo:", e);
  }
  const last = gsc?.at(-1) ?? null;
  const prev = gsc && gsc.length > 1 ? gsc[gsc.length - 2] : null;
  const week = (gsc ?? []).slice(-7);
  const weekClicks = week.reduce((s, d) => s + d.clicks, 0);
  const weekImpr = week.reduce((s, d) => s + d.impressions, 0);
  const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  const src = "Google Search Console (sc-domain:stageio.fr), données fraîches incluses";
  const defNote = "Jours de Search Console en heure du Pacifique (9 h de décalage avec Paris) ; le dernier jour est encore partiel et se complète pendant 2 à 3 jours.";

  return (
    <Section title="Aujourd'hui : argent et Google" subtitle={last ? `Google : dernier jour disponible, ${dayLabel(last.date)} (encore partiel).` : undefined}>
      <KpiGrid>
        <Kpi
          hero
          accent="green"
          href="/admin/revenus?p=7"
          label="Encaissé aujourd'hui"
          value={euros(todayCents)}
          sub={`${todayPayments} paiement${todayPayments > 1 ? "s" : ""} · ${vs(todayCents, yesterdayCents, (n) => euros(n))}`}
          definition="Paiements réussis depuis minuit (heure de Paris), remboursements déduits : renouvellements et nouveaux paiements."
          source="Stripe"
        />
        {gsc && last ? (
          <>
            <Kpi
              accent="blue"
              label="Impressions Google"
              value={int(last.impressions)}
              sub={prev ? vs(last.impressions, prev.impressions, int) : undefined}
              definition={`Nombre de fois où une page de stageio.fr est apparue dans les résultats Google ce jour-là. ${defNote}`}
              source={src}
            />
            <Kpi
              accent="blue"
              label="Clics Google"
              value={int(last.clicks)}
              sub={prev ? vs(last.clicks, prev.clicks, int) : undefined}
              definition={`Clics depuis les résultats Google vers stageio.fr ce jour-là. ${defNote}`}
              source={src}
            />
            <Kpi
              accent="blue"
              label="Google, 7 derniers jours"
              value={`${int(weekClicks)} clics`}
              sub={`${int(weekImpr)} impressions · taux de clic ${pct(weekImpr ? weekClicks / weekImpr : null)} · position ${last.position.toFixed(1)}`}
              definition={`Somme des 7 derniers jours de Search Console, dernier jour partiel compris. Position : position moyenne du dernier jour. ${defNote}`}
              source={src}
            />
          </>
        ) : (
          <Insufficient>{gscError ?? "Aucune donnée Search Console pour l'instant."}</Insufficient>
        )}
      </KpiGrid>
    </Section>
  );
}
