import Link from "next/link";
import { Suspense } from "react";
import { Card, Insufficient, Kpi, KpiGrid, Section } from "@/components/admin/cockpit/Kpi";
import { PeriodBar } from "@/components/admin/cockpit/PeriodBar";
import { LineChart } from "@/components/admin/cockpit/LineChart";
import { BarChart } from "@/components/admin/cockpit/BarChart";
import { SERIES_COLORS } from "@/components/admin/cockpit/chartUtils";
import { activeSince, deviceBreakdownIn, lpVisitsIn, profilesByIds, signupsIn, type DeviceCounts } from "@/lib/admin/cockpit/db";
import { delta, euros, int, parsePeriod, pct, periodRanges } from "@/lib/admin/cockpit/format";
import { loadSnapshot, nowMs } from "@/lib/admin/cockpit/load";
import {
  DAY_MS,
  churnIn,
  currentState,
  dailyRevenue,
  duplicateSubs,
  firstPaidBySub,
  mrrAt,
  mrrSeries,
  movementIn,
  paidSubs,
  revenueIn,
} from "@/lib/admin/cockpit/metrics";
import { requireAdminPage } from "@/lib/admin/accessCode";
import { TodayLive } from "@/components/admin/cockpit/TodayLive";
import { TodayMoneySeo } from "@/components/admin/cockpit/TodayMoneySeo";
import { startOfParisDay } from "@/lib/admin/cockpit/format";
import { CreatorsPanel } from "@/components/admin/cockpit/CreatorsPanel";
import { Funnel, type FunnelData } from "@/components/admin/cockpit/Funnel";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadCreatorData, loadCreatorRoster, type CreatorData } from "@/lib/creators/store";
import { earningsEur, rpmOf } from "@/lib/creators/earnings";
import { loadRpmDefaults, ratesFor } from "@/lib/creators/rates";
import { startSimulationAction } from "@/app/admin/simulation/actions";
import { rpmEuros, viewsGainedIn } from "@/lib/creators/tiktokViews";
import { autoOfferBlockers } from "@/lib/admin/autoStatus";
import { DailyGoalGauge } from "@/components/admin/goals/DailyGoalGauge";
import { dailyGoalFrom } from "@/lib/admin/dailyGoal";
import { loadSavedGoals } from "@/lib/admin/goalsData";
import { monthRange } from "@/lib/admin/cockpit/format";
import { goalFor } from "@/lib/admin/goals";

// Vue d'ensemble du cockpit : « comment se porte Stageio aujourd'hui ? ».
// Chiffres de paiement lus dans Stripe (instantané de 30 min max), comptes
// et activité dans Supabase. Chaque tuile a sa définition et sa source.
export const maxDuration = 60;

export default async function CockpitOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; createurs?: string; n?: string; ko?: string }>;
}) {
  await requireAdminPage();
  const { p, createurs, n, ko } = await searchParams;
  const period = parsePeriod(p);
  const now = nowMs();
  const { current, previous } = periodRanges(period, now);
  const { snap, error } = await loadSnapshot();

  const [signupsCur, signupsPrev, active7, active30, autoBlockers, savedGoals, creatorData, creatorRoster, rpmDefaults] = await Promise.all([
    signupsIn(current).catch(() => null),
    signupsIn(previous).catch(() => null),
    activeSince(now - 7 * DAY_MS).catch(() => null),
    activeSince(now - 30 * DAY_MS).catch(() => null),
    autoOfferBlockers().catch(() => [] as string[]),
    loadSavedGoals().catch(() => null),
    loadCreatorData().catch((err): CreatorData | null => {
      console.error("cockpit: vidéos créateurs illisibles", err);
      return null;
    }),
    loadCreatorRoster().catch(() => []),
    loadRpmDefaults(),
  ]);
  // Entonnoir (20/11) : fonction SQL admin_funnel, comptes créés sur la période.
  const funnelOf = async (r: { start: number; end: number }): Promise<FunnelData | null> => {
    // Client non typé : la fonction n'est pas dans les types générés.
    const db = createAdminClient() as unknown as { rpc: (fn: string, args: object) => PromiseLike<{ data: unknown; error: unknown }> };
    const { data, error } = await db.rpc("admin_funnel", { p_start: new Date(r.start).toISOString(), p_end: new Date(r.end).toISOString() });
    return error || !data ? null : (data as FunnelData);
  };
  const [funnelCur, funnelPrev] = await Promise.all([funnelOf(current).catch(() => null), funnelOf(previous).catch(() => null)]);
  // Visites de la page d'accueil (9/12) : une par personne et par jour.
  const [lpCur, lpPrev] = await Promise.all([lpVisitsIn(current).catch(() => null), lpVisitsIn(previous).catch(() => null)]);
  const lpSignupRate = lpCur && signupsCur ? signupsCur.length / lpCur : null;
  // Téléphone ou PC (10/12) : noté depuis le 10/12 au soir, « inconnu » avant.
  const devices = await deviceBreakdownIn(current).catch(() => null);
  const deviceLine = (c: DeviceCounts) => {
    const known = c.mobile + c.tablet + c.desktop;
    if (known === 0) return "pas encore de données";
    const share = (n: number) => `${Math.round((n / known) * 100)} %`;
    return `téléphone ${share(c.mobile)} (${c.mobile}) · PC ${share(c.desktop)} (${c.desktop})${c.tablet ? ` · tablette ${share(c.tablet)} (${c.tablet})` : ""}`;
  };
  // Créateurs (20/11, Nathan : « combien on doit aux créateurs, s'ils se sont
  // inscrits ») : inscriptions sur la période, et gains d'après les vues
  // relevées et le tarif de chaque vidéo (lib/creators/earnings.ts).
  const inRange = (iso: string, r: { start: number; end: number }) => {
    const t = Date.parse(iso);
    return t >= r.start && t < r.end;
  };
  const creatorsCur = creatorRoster.filter((c) => inRange(c.created_at, current)).length;
  const creatorsPrev = creatorRoster.filter((c) => inRange(c.created_at, previous)).length;
  const creatorVideos = (creatorData?.videos ?? []).filter((v) => v.creator_id);
  const creatorsWithVideo = new Set(creatorVideos.map((v) => v.creator_id)).size;
  // Tarif de chaque vidéo : celui de son créateur (à part ou par défaut), réglé dans /admin/createurs.
  const creatorRates = new Map(creatorRoster.map((c) => [c.id, ratesFor(c, rpmDefaults)]));
  const rpmOfVideo = (v: (typeof creatorVideos)[number]) =>
    rpmOf({ kind: v.kind ?? null, declared_face: v.declared_face ?? null, approved_face: v.approved_face ?? null }, creatorRates.get(v.creator_id!) ?? rpmDefaults);
  const owedTotal = creatorVideos.reduce((sum, v) => sum + earningsEur(v.views ?? 0, rpmOfVideo(v)), 0);
  const owedIn = (r: { start: number; end: number }) =>
    creatorVideos.reduce(
      (sum, v) =>
        sum +
        earningsEur(
          viewsGainedIn((creatorData?.snapshots ?? []).filter((x) => x.video_id === v.id), r),
          rpmOfVideo(v),
        ),
      0,
    );
  const owedCur = owedIn(current);
  const owedPrev = owedIn(previous);
  const lastCreator = creatorRoster[0] ?? null;
  const autoAlert =
    autoBlockers.length > 0
      ? { tone: "is-bad", text: `Stageio Auto n'est pas proposée : ${autoBlockers.join(" ; ")}`, href: "/admin/sante" }
      : null;

  if (!snap) {
    return (
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 12px" }}>Vue d&apos;ensemble</h1>
        <Suspense fallback={null}>
          <TodayLive now={now} />
        </Suspense>
        {autoAlert && (
          <p className="cockpit-pill is-bad" style={{ fontSize: 13, padding: "6px 12px", borderRadius: 10, margin: "16px 0 0", display: "inline-block" }}>
            <span aria-hidden>⛔</span> {autoAlert.text}
          </p>
        )}
        <div style={{ marginTop: 16 }} />
        <Card>
          <p style={{ margin: 0, fontSize: 14 }}>
            Lecture Stripe impossible pour l&apos;instant ({error}). Les chiffres de paiement ne sont pas affichés plutôt que d&apos;être faux.
          </p>
        </Card>
      </div>
    );
  }

  const firstPaid = firstPaidBySub(snap.invoices);
  const paid = paidSubs(snap, firstPaid);
  const state = currentState(paid, now);
  const mrrSeriesNow = mrrAt(paid, now);
  const mrr7 = mrrAt(paid, now - 7 * DAY_MS);
  const mrr30 = mrrAt(paid, now - 30 * DAY_MS);
  const revCur = revenueIn(snap, current);
  const revPrev = revenueIn(snap, previous);
  const mvCur = movementIn(snap, current, firstPaid);
  const mvPrev = movementIn(snap, previous, firstPaid);
  const chCur = churnIn(paid, current);
  const chPrev = churnIn(paid, previous);
  const series = mrrSeries(paid, current);
  const daily = dailyRevenue(snap, current);

  // Créateurs TikTok (16/11) : vues gagnées sur la période par les vidéos
  // suivies, et RPM = encaissé ÷ milliers de vues. Le RPM brut compte tout
  // l'encaissé (Facebook, emails…) ; le RPM « en plus » retire le rythme
  // d'encaissement des 14 jours qui ont précédé la première vidéo suivie.
  const creatorViewsCur = creatorData ? viewsGainedIn(creatorData.snapshots, current) : 0;
  const creatorViewsPrev = creatorData ? viewsGainedIn(creatorData.snapshots, previous) : 0;
  const grossCur = revCur.recurringCents + revCur.oneTimeCents;
  const grossPrev = revPrev.recurringCents + revPrev.oneTimeCents;
  const firstVideoAt = creatorData?.videos.length ? Math.min(...creatorData.videos.map((v) => Date.parse(v.added_at))) : null;
  let extraCur: number | null = null;
  if (firstVideoAt !== null) {
    const base = revenueIn(snap, { start: firstVideoAt - 14 * DAY_MS, end: firstVideoAt });
    const basePerDay = (base.recurringCents + base.oneTimeCents) / 14;
    const tracked = { start: Math.max(current.start, firstVideoAt), end: current.end };
    if (tracked.end > tracked.start) {
      const rev = revenueIn(snap, tracked);
      extraCur = rev.recurringCents + rev.oneTimeCents - basePerDay * ((tracked.end - tracked.start) / DAY_MS);
    }
  }
  const rpmCur = rpmEuros(grossCur, creatorViewsCur);
  const rpmPrev = rpmEuros(grossPrev, creatorViewsPrev);
  const rpmExtra = extraCur !== null ? rpmEuros(Math.max(0, extraCur), creatorViewsCur) : null;
  const gainedByVideo = new Map(
    (creatorData?.videos ?? []).map((v) => [v.id, viewsGainedIn(creatorData!.snapshots.filter((s) => s.video_id === v.id), current)]),
  );
  const rpmFmt = (x: number | null) => (x === null ? "—" : `${x.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);

  // Conversion : inscrits de la période qui ont payé (abonnement ou accès à vie), à n'importe quelle date depuis.
  const payerIds = new Set<string>([
    ...paid.map((s) => s.userId).filter((id): id is string => !!id),
    ...snap.oneTime.map((o) => o.userId),
  ]);
  const conv = (ids: string[] | null) => (ids && ids.length > 0 ? ids.filter((id) => payerIds.has(id)).length / ids.length : null);
  const convCur = conv(signupsCur);
  const convPrev = conv(signupsPrev);

  // Alertes (règles fixes, détaillées sur « Abonnements et churn » et « Santé et données »).
  const payerProfiles = await profilesByIds([...payerIds]).catch(() => null);
  const missingCredit = payerProfiles ? [...payerIds].filter((id) => (payerProfiles.get(id)?.total_paid_cents ?? 0) <= 0).length : null;
  const duplicates = duplicateSubs(paid, now).length;
  const cancels7 = movementIn(snap, { start: now - 7 * DAY_MS, end: now }, firstPaid).cancelRequests;
  const cancelsPrev7 = movementIn(snap, { start: now - 14 * DAY_MS, end: now - 7 * DAY_MS }, firstPaid).cancelRequests;
  const alerts = [
    autoAlert,
    state.pastDue.count > 0 && { tone: "is-bad", text: `${state.pastDue.count} renouvellement(s) refusé(s), comptés comme partis (${euros(state.pastDue.mrr)}/mois si Stripe réussit à les encaisser)`, href: "/admin/abonnements?statut=impaye" },
    mvCur.failedOpen > 0 && { tone: "is-bad", text: `${mvCur.failedOpen} paiement(s) refusé(s) encore récupérable(s) (abonnement en cours)`, href: "/admin/abonnements?statut=impaye" },
    state.scheduled.count > 0 && { tone: "is-warn", text: `${state.scheduled.count} résiliation(s) programmée(s) (${euros(state.scheduled.mrr)} de MRR à risque)`, href: "/admin/abonnements?statut=programme" },
    cancels7 >= 3 && cancels7 >= 2 * Math.max(1, cancelsPrev7) && { tone: "is-bad", text: `Hausse des résiliations : ${cancels7} demandes en 7 jours contre ${cancelsPrev7} les 7 jours d'avant`, href: "/admin/abonnements" },
    missingCredit && { tone: "is-warn", text: `${missingCredit} payeur(s) Stripe sans paiement noté en base`, href: "/admin/sante" },
    duplicates > 0 && { tone: "is-warn", text: `${duplicates} client(s) avec deux abonnements en cours`, href: "/admin/sante" },
    revCur.disputes > 0 && { tone: "is-bad", text: `${revCur.disputes} litige(s) bancaire(s) sur la période`, href: "/admin/sante" },
  ].filter((a): a is { tone: string; text: string; href: string } => !!a);

  const signed = (cents: number) => `${cents >= 0 ? "+" : "−"}${euros(Math.abs(cents))}`;

  // Objectif du jour (30/10) : ce qu'il faut encaisser aujourd'hui pour tenir
  // l'objectif du mois. Revenu total et défi d'un an : onglet Objectifs.
  const thisMonth = monthRange(undefined, now);
  const todayGoal = dailyGoalFrom(snap, thisMonth.range, goalFor(thisMonth.key, savedGoals?.goals ?? {}), now);
  const todayStart = startOfParisDay(now);
  const yesterdayCents = revenueIn(snap, { start: startOfParisDay(todayStart - 3_600_000), end: todayStart }).netCents;
  const dayLabel = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(now);
  const monthName = new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "Europe/Paris" }).format(now);

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <DailyGoalGauge goal={todayGoal} dayLabel={dayLabel} monthName={monthName} />
      </div>
      <Suspense fallback={null}>
        <TodayMoneySeo todayCents={todayGoal.todayCents} todayPayments={todayGoal.todayPayments} yesterdayCents={yesterdayCents} />
      </Suspense>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, margin: "0 0 4px" }}>Vue d&apos;ensemble</h1>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a href="/admin/demo?v=a" target="_blank" rel="noreferrer" className="btn btn-primary" style={{ fontSize: 13 }}>
            🎬 Simulation A · onboarding actuel
          </a>
          <a href="/admin/demo?v=b" target="_blank" rel="noreferrer" className="btn btn-primary" style={{ fontSize: 13 }}>
            🎬 Simulation B · parcours court
          </a>
        </div>
      </div>
      <p style={{ margin: "0 0 16px", fontSize: 13, color: "var(--color-neutral-600)" }}>
        Comment se porte Stageio : {period} derniers jours, comparés aux {period} jours d&apos;avant.
      </p>
      <Suspense fallback={null}>
        <TodayLive now={now} />
      </Suspense>
      <div style={{ marginTop: 28 }}>
        <PeriodBar path="/admin" period={period} computedAt={snap.computedAt} />
      </div>

      {alerts.length > 0 && (
        <Section title="À regarder">
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {alerts.map((a) => (
              <Link key={a.text} href={a.href} className={`cockpit-pill ${a.tone}`} style={{ fontSize: 13, padding: "6px 12px", borderRadius: 10, textDecoration: "none", alignSelf: "flex-start" }}>
                <span aria-hidden>{a.tone === "is-bad" ? "⛔" : "⚠️"}</span> {a.text}
              </Link>
            ))}
          </div>
        </Section>
      )}

      <Section title="Revenus">
        <KpiGrid>
          <Kpi
            hero
            accent="green"
            href="/admin/revenus"
            label="MRR actuel"
            value={euros(state.mrr)}
            sub={
              <>
                {state.active} abonnement{state.active > 1 ? "s" : ""} payant{state.active > 1 ? "s" : ""} · 7 j : {signed(mrrSeriesNow - mrr7)} · 30 j : {signed(mrrSeriesNow - mrr30)}
              </>
            }
            definition="Revenu récurrent mensuel des abonnements en cours et à jour de paiement, ramené au mois (hebdo × 52 / 12). Exclut les impayés, les pauses et l'accès à vie (paiement unique). Les variations comparent les abonnements en cours à chaque date, impayés compris (l'historique des impayés n'est pas reconstituable)."
            source="Stripe, abonnements"
          />
          <Kpi
            accent="green"
            href={`/admin/revenus?p=${period}`}
            label="Encaissé sur la période"
            value={euros(revCur.recurringCents + revCur.oneTimeCents)}
            delta={delta(revCur.recurringCents + revCur.oneTimeCents, revPrev.recurringCents + revPrev.oneTimeCents, (n) => euros(n))}
            sub={`Abonnements ${euros(revCur.recurringCents)} · à vie ${euros(revCur.oneTimeCents)}`}
            definition="Paiements réussis pendant la période : factures d'abonnement payées et achats à vie. Brut, avant remboursements et frais Stripe."
            source="Stripe, factures et sessions de paiement"
          />
          <Kpi
            accent="amber"
            href={`/admin/revenus?p=${period}`}
            label="Remboursé"
            value={euros(revCur.refundedCents)}
            delta={delta(revCur.refundedCents, revPrev.refundedCents, (n) => euros(n))}
            goodWhen="down"
            sub={`${revCur.refunds} remboursement${revCur.refunds > 1 ? "s" : ""} · net ${euros(revCur.netCents)}`}
            definition="Remboursements réussis pendant la période, quelle que soit la date du paiement d'origine. Net = encaissé − remboursé (frais Stripe non déduits)."
            source="Stripe, remboursements"
          />
        </KpiGrid>
      </Section>

      <Section title="Page d'accueil" subtitle="Une visite = une personne arrivée sur stageio.fr, comptée une seule fois par jour. Suivi depuis le 9 décembre.">
        <KpiGrid>
          <Kpi
            accent="green"
            label="Visites de la page d'accueil"
            value={lpCur === null ? "—" : int(lpCur)}
            delta={lpCur !== null && lpPrev ? delta(lpCur, lpPrev, (x) => int(x)) : undefined}
            definition="Personnes arrivées sur la page d'accueil pendant la période. Une seule visite par jour pour une même adresse IP, un même navigateur ou un même compte, même si elle recharge la page ou revient plusieurs fois. Les robots ne sont pas comptés : la visite n'est notée qu'une fois la page affichée dans un vrai navigateur."
            source="Table lp_visits (signal de la page d'accueil)"
          />
          <Kpi
            accent="green"
            label="Inscrits / visites"
            value={lpSignupRate === null ? "—" : pct(lpSignupRate)}
            definition="Comptes créés sur la période divisés par les visites de la page d'accueil. Indicatif : on peut aussi s'inscrire depuis une fiche offre ou un guide, sans passer par l'accueil."
            source="Profils et lp_visits"
          />
          <Kpi
            accent="green"
            label="Téléphone ou PC"
            value={devices && devices.signups.mobile + devices.signups.tablet + devices.signups.desktop > 0 ? `${Math.round((devices.signups.mobile / (devices.signups.mobile + devices.signups.tablet + devices.signups.desktop)) * 100)} % sur téléphone` : "—"}
            sub={devices ? `Inscrits : ${deviceLine(devices.signups)} · Visites : ${deviceLine(devices.visits)} · Payants : ${deviceLine(devices.payers)}` : undefined}
            definition="Inscrits de la période selon l'appareil de l'inscription, puis visites de la page d'accueil et payants. Noté depuis le 10 décembre au soir : les comptes d'avant n'ont pas d'appareil et ne sont pas comptés dans les pourcentages."
            source="Navigateur à l'inscription et à la visite (profiles.signup_device, lp_visits.device)"
          />
        </KpiGrid>
      </Section>

      <Section title="Entonnoir" subtitle="Comptes créés sur la période : combien restent à chaque étape (entre parenthèses, la période d'avant).">
        {funnelCur ? <Funnel data={funnelCur} prev={funnelPrev} /> : <Insufficient />}
      </Section>

      <Section title="Simulation du parcours" subtitle="La vraie app avec un compte de test neuf : rejoue le parcours d'un inscrit, gratuit ou Premium.">
        <div className="flex flex-wrap gap-2">
          {(["gratuit", "premium"] as const).map((kind) => (
            <form key={kind} action={startSimulationAction}>
              <input type="hidden" name="kind" value={kind} />
              <button type="submit" className={`btn${kind === "gratuit" ? " btn-primary" : ""}`} style={{ fontSize: 14 }}>
                {kind === "gratuit" ? "▶ Parcours non Premium" : "▶ Parcours Premium"}
              </button>
            </form>
          ))}
          <a href="/admin/simulation" className="btn" style={{ fontSize: 14 }}>
            Ouvrir la simulation
          </a>
        </div>
      </Section>

      <Section title="Créateurs TikTok" subtitle="Vues des vidéos collées en bas de page, relevées toutes les 3 h.">
        <KpiGrid>
          <Kpi
            accent="green"
            href="#createurs"
            cta="Voir les vidéos"
            label="Vues sur la période"
            value={int(creatorViewsCur)}
            delta={delta(creatorViewsCur, creatorViewsPrev, (x) => int(x))}
            sub={`${creatorData?.videos.length ?? 0} vidéo${(creatorData?.videos.length ?? 0) > 1 ? "s" : ""} suivie${(creatorData?.videos.length ?? 0) > 1 ? "s" : ""}`}
            definition="Vues gagnées pendant la période par toutes les vidéos suivies : vues au dernier relevé de la période moins vues au dernier relevé d'avant. Une vidéo relevée pour la première fois pendant la période compte toutes ses vues."
            source="Pages publiques TikTok, relevé toutes les 3 h"
          />
          <Kpi
            accent="green"
            href="#createurs"
            cta="Voir les vidéos"
            label="RPM"
            value={rpmFmt(rpmCur)}
            delta={rpmCur !== null && rpmPrev !== null ? delta(rpmCur, rpmPrev, (x) => rpmFmt(x)) : undefined}
            sub={`En plus du rythme d'avant : ${rpmFmt(rpmExtra)} · repères : 2 € minimum, 4 €+ parfait`}
            definition="Encaissé sur la période (abonnements + accès à vie, brut) ÷ (vues créateurs ÷ 1000). Il compte aussi ce qu'apportent Facebook, les emails et Google. « En plus du rythme d'avant » retire l'encaissement quotidien moyen des 14 jours avant la première vidéo suivie : c'est l'estimation du revenu dû aux créateurs."
            source="Stripe + relevés TikTok"
          />
          <Kpi
            accent="green"
            href="/admin/createurs"
            cta="Voir les créateurs"
            label="Créateurs inscrits"
            value={int(creatorRoster.length)}
            delta={delta(creatorsCur, creatorsPrev, (x) => int(x))}
            sub={`${int(creatorsCur)} sur la période · ${int(creatorsWithVideo)} avec au moins une vidéo${lastCreator ? ` · dernier : ${lastCreator.name}, ${new Date(lastCreator.created_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}` : ""}`}
            definition="Comptes créés sur stageio.fr/createurs/inscription. La variation compare les inscriptions de la période à celles de la période d'avant."
            source="Table creators"
          />
          <Kpi
            accent="green"
            href="/admin/createurs"
            cta="Détail par créateur"
            label="Dû aux créateurs (période)"
            value={euros(owedCur)}
            delta={delta(owedCur, owedPrev, (x) => euros(x))}
            sub={`Total gagné depuis le début : ${euros(owedTotal)} (aucun versement n'est encore noté)`}
            definition="Vues gagnées sur la période par chaque vidéo d'un créateur inscrit × son tarif pour 1 000 vues : carrousel 0,50 €, vidéo faceless 1 €, vidéo face 1,50 € (type validé par Stageio, sinon déclaré). Le total compte toutes les vues relevées. Les versements déjà faits ne sont pas déduits."
            source="Relevés TikTok + tarifs créateurs"
          />
        </KpiGrid>
      </Section>

      <Section title="Abonnements">
        <KpiGrid>
          <Kpi
            accent="blue"
            href={`/admin/abonnements?p=${period}`}
            label="Nouveaux abonnements"
            value={int(mvCur.newSubs)}
            delta={delta(mvCur.newSubs, mvPrev.newSubs)}
            sub={`+ ${mvCur.lifetimeBuyers} accès à vie`}
            definition="Abonnements dont le premier paiement a eu lieu pendant la période. L'accès à vie est compté à part."
            source="Stripe"
          />
          <Kpi
            accent="blue"
            href={`/admin/abonnements?p=${period}`}
            label="Renouvellements réussis"
            value={int(mvCur.renewals)}
            delta={delta(mvCur.renewals, mvPrev.renewals)}
            sub={euros(mvCur.renewalCents)}
            definition="Factures de renouvellement (2e paiement et suivants) payées pendant la période."
            source="Stripe, factures subscription_cycle"
          />
          <Kpi
            accent="pink"
            href="/admin/annulations"
            cta="Voir pourquoi"
            label="Clients perdus"
            value={int(chCur.churned)}
            delta={delta(chCur.churned, chPrev.churned)}
            goodWhen="down"
            sub={`Churn ${pct(chCur.rate)} · ${chCur.voluntary} volontaire${chCur.voluntary > 1 ? "s" : ""}, ${chCur.involuntary} impayé${chCur.involuntary > 1 ? "s" : ""}`}
            definition="Abonnements en cours au début de la période et terminés pendant celle-ci. Un renouvellement refusé compte comme un départ dès le refus (impayé), même si Stripe réessaie encore ; une résiliation programmée ne compte qu'à la fin réelle de l'accès payé. Taux = perdus / abonnés au début de la période."
            source="Stripe, fin réelle des abonnements et renouvellements refusés"
          />
          <Kpi
            accent="pink"
            href="/admin/abonnements?statut=impaye"
            label="Paiements échoués"
            value={int(mvCur.failedOpen)}
            delta={delta(mvCur.failedOpen, mvPrev.failedOpen)}
            goodWhen="down"
            sub={`${mvCur.recoveredAfterFailure} récupéré${mvCur.recoveredAfterFailure > 1 ? "s" : ""} après un échec`}
            definition="Factures d'abonnement émises pendant la période, tentées et toujours impayées. « Récupérés » : payées après au moins un échec."
            source="Stripe, factures"
          />
        </KpiGrid>
      </Section>

      <Section title="Utilisateurs">
        <KpiGrid>
          <Kpi
            accent="violet"
            href="/admin/inscriptions"
            cta="Jour par jour"
            label="Nouveaux inscrits"
            value={signupsCur ? int(signupsCur.length) : <Insufficient />}
            delta={signupsCur && signupsPrev ? delta(signupsCur.length, signupsPrev.length) : null}
            definition="Comptes créés pendant la période."
            source="Supabase, profils"
          />
          <Kpi
            accent="violet"
            href="/admin/cohortes"
            label="Inscription → payant"
            value={convCur === null ? <Insufficient /> : pct(convCur)}
            delta={convCur !== null && convPrev !== null ? delta(Math.round(convCur * 1000), Math.round(convPrev * 1000), (n) => `${(n / 10).toLocaleString("fr-FR")} pt`) : null}
            definition="Part des inscrits de la période qui ont payé au moins une fois (abonnement ou accès à vie), à ce jour. La période récente est sous-estimée : ses inscrits ont eu moins de temps pour payer."
            source="Supabase (inscrits) + Stripe (payeurs)"
          />
          <Kpi
            accent="green"
            href="/admin/users"
            cta="Voir les comptes"
            label="Actifs 7 jours"
            value={active7 === null ? <Insufficient /> : int(active7)}
            sub={active30 === null ? undefined : `${int(active30)} sur 30 jours`}
            definition="Comptes dont la dernière activité dans l'appli date de moins de 7 jours (30 jours en dessous). Seule la dernière activité est enregistrée : l'évolution passée n'est pas disponible."
            source="Supabase, profils.last_active_at"
          />
        </KpiGrid>
      </Section>

      <Section title="Évolution" subtitle="MRR des abonnements en cours chaque jour (impayés compris) et encaissements quotidiens.">
        <div className="cockpit-grid-2">
          <Card title="MRR">
            <LineChart times={series.map((x) => x.t)} series={[{ name: "MRR", color: SERIES_COLORS[0], values: series.map((x) => x.mrr) }]} unit="eur" caption="MRR quotidien" />
          </Card>
          <Card title="Encaissements par jour">
            <BarChart
              times={daily.map((x) => x.t)}
              series={[
                { name: "Abonnements", color: SERIES_COLORS[0], values: daily.map((x) => x.recurring) },
                { name: "Accès à vie", color: SERIES_COLORS[1], values: daily.map((x) => x.oneTime) },
              ]}
              unit="eur"
              caption="Encaissements quotidiens par type"
            />
          </Card>
        </div>
      </Section>

      <CreatorsPanel
        videos={creatorData?.videos ?? []}
        gained={gainedByVideo}
        now={now}
        notice={createurs}
        added={n ? Number(n) : undefined}
        rejected={ko ? Number(ko) : undefined}
        missingTable={creatorData?.missingTable ?? false}
      />

      <p style={{ marginTop: 24, fontSize: 12, color: "var(--color-neutral-500)" }}>
        Détail : <Link href={`/admin/revenus?p=${period}`}>revenus</Link> · <Link href={`/admin/abonnements?p=${period}`}>abonnements et churn</Link> ·{" "}
        <Link href="/admin/cohortes">cohortes</Link> · <Link href="/admin/sante">santé et définitions</Link>
      </p>
    </div>
  );
}
