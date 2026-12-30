import { Card, Kpi, KpiGrid, Section } from "@/components/admin/cockpit/Kpi";
import { requireAdminPage } from "@/lib/admin/accessCode";
import { dateTime, euros, int, pct } from "@/lib/admin/cockpit/format";
import { loadSnapshot, nowMs } from "@/lib/admin/cockpit/load";
import type { Range } from "@/lib/admin/cockpit/metrics";
import type { StripeSnapshot } from "@/lib/admin/cockpit/types";
import { withTimeout } from "@/lib/admin/dashboardStats";
import { emailOfferAmong, loadArmEvents } from "@/lib/admin/priceTestData";
import { armStats, PLAN_LABELS, probabilityTestBetter, purchasesIn, verdictFor, type ArmStats, type BuyerPlan, type Verdict } from "@/lib/admin/priceTestStats";
import { PRICE_TESTS, type PriceTest } from "@/lib/pricing/tests";
import { PAYWALL_TEST, paywallVariant, type PaywallVariant } from "@/lib/premium/paywallTest";
import { EXIT_OFFER, exitOfferVariant, type ExitOfferVariant } from "@/lib/ab/exitOffer";
import { TITLE_LABELS, TITLE_TEST, titleVariant } from "@/lib/ab/title";
import { TRUST_LABELS, TRUST_TEST, trustVariant, type TrustVariant } from "@/lib/ab/trust";
import { FUNNEL_AB_END, FUNNEL_AB_START, FUNNEL_GROUPS, FUNNEL_LABELS, funnelSeen, type FunnelGroup } from "@/lib/ab/funnel";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLAN_PRICES, PLAN_PRICES_B, PRICE_AB_END, PRICE_AB_START, priceGroup, type PriceGroup } from "@/lib/pricing/plans";

// Tests de prix (29/10, Nathan : « un onglet test, et à chaque test [...]
// tu mettras les stats, si c'est concluant ou pas »). Chaque test est
// comparé aux mêmes heures juste avant son début (même durée que ce qui a
// déjà tourné). Le verdict se lit sur le paywall seul : les personnes qui
// avaient une offre 48 h par email (prix à part) sont mises de côté, puis
// montrées avec tout le monde plus bas.
export const maxDuration = 60;

const muted = { color: "var(--color-neutral-600)" } as const;
const HOUR = 3_600_000;
const PLANS: BuyerPlan[] = ["premium_monthly", "premium_lifetime", "auto_monthly", "auto_lifetime"];

const TONES: Record<Verdict["tone"], { bg: string; border: string; icon: string }> = {
  good: { bg: "#e9f8ef", border: "#0f9c56", icon: "✅" },
  bad: { bg: "#fdecec", border: "#c2262b", icon: "❌" },
  neutral: { bg: "#fff7e6", border: "#d98a00", icon: "⚖️" },
  wait: { bg: "var(--color-surface)", border: "var(--color-divider)", icon: "⏳" },
};

type ArmData = { range: Range; events: { viewers: string[]; checkouts: string[]; emailOffer: string[] } | null; purchases: ReturnType<typeof purchasesIn>; buyerEmailOffer: Set<string> };

async function loadArm(snap: StripeSnapshot, range: Range): Promise<ArmData> {
  const startIso = new Date(range.start).toISOString();
  const endIso = new Date(range.end).toISOString();
  const purchases = purchasesIn(snap, range);
  const buyers = [...new Set(purchases.map((p) => p.userId).filter((u): u is string => !!u))];
  const [events, buyerEmailOffer] = await Promise.all([
    withTimeout(loadArmEvents(startIso, endIso).catch(() => null), 20_000, null).then((r) => r.value),
    emailOfferAmong(buyers, startIso, endIso).catch(() => new Set<string>()),
  ]);
  return { range, events, purchases, buyerEmailOffer };
}

function statsFor(arm: ArmData, paywallOnly: boolean): ArmStats | null {
  if (!arm.events) return null;
  const email = new Set([...arm.events.emailOffer, ...arm.buyerEmailOffer]);
  const keep = paywallOnly ? (u: string | null) => u !== null && !email.has(u) : () => true;
  return armStats({ viewers: arm.events.viewers, checkouts: arm.events.checkouts, purchases: arm.purchases }, keep);
}

export default async function TestsPage() {
  await requireAdminPage();
  const now = nowMs();
  const { snap, error } = await loadSnapshot();
  if (!snap) {
    return (
      <Card>
        <p style={{ margin: 0 }}>Lecture Stripe impossible pour l&apos;instant ({error}) : recharge dans quelques minutes.</p>
      </Card>
    );
  }
  const [funnelAb, results, paywallAb, priceAb, exitAb, trustAb, titleAb] = await Promise.all([
    funnelAbResult(snap, now),
    Promise.all(PRICE_TESTS.map((t) => testResult(snap, t, now))),
    paywallAbResult(snap, now),
    priceAbResult(snap, now),
    exitAbResult(snap, now),
    pageAbResult(snap, now, TRUST_TEST.start, trustVariant, ["avant", "confiance"]),
    pageAbResult(snap, now, TITLE_TEST.start, titleVariant, ["offres", "candidatures"]),
  ]);

  return (
    <div>
      <h1 style={{ fontSize: 24, margin: 0 }}>Tests de prix</h1>
      <p style={{ fontSize: 13.5, margin: "6px 0 0", maxWidth: "80ch", ...muted }}>
        Chaque test est comparé aux mêmes heures juste avant son début. Le chiffre qui tranche : l&apos;argent encaissé par personne qui voit le
        paywall. Un prix plus haut peut faire moins de payants mais plus d&apos;argent ; seul ce chiffre dit lequel l&apos;emporte.
      </p>
      <PageAbBlock title="Test A/B : titre de la page des prix" start={TITLE_TEST.start} labels={TITLE_LABELS} rows={titleAb} />
      <PageAbBlock title="Test A/B : version « confiance » au moment de payer" start={TRUST_TEST.start} labels={TRUST_LABELS} rows={trustAb} />
      <FunnelAbBlock rows={funnelAb} />
      <ExitAbBlock rows={exitAb} />
      <PriceAbBlock rows={priceAb} />
      <PaywallAbBlock rows={paywallAb} />
      {results.map((r) => (
        <TestBlock key={r.test.id} {...r} />
      ))}
    </div>
  );
}

// Test A/B du paywall (8/11) : les deux versions tournent en même temps, la
// moitié des comptes chacune (tirage fixe par compte, voir paywallTest.ts).
type AbRow = { variant: PaywallVariant; viewers: number; checkouts: number; buyers: number; cents: number };

async function paywallAbResult(snap: StripeSnapshot, now: number): Promise<AbRow[] | null> {
  const end = Math.min(now, Date.parse(PAYWALL_TEST.endIso));
  const range = { start: Date.parse(PAYWALL_TEST.startIso), end };
  const events = await withTimeout(
    loadArmEvents(PAYWALL_TEST.startIso, new Date(end).toISOString()).catch(() => null),
    20_000,
    null,
  ).then((r) => r.value);
  if (!events) return null;
  const viewers = new Set(events.viewers);
  const rows: Record<PaywallVariant, AbRow> = {
    mensuel: { variant: "mensuel", viewers: 0, checkouts: 0, buyers: 0, cents: 0 },
    a_vie: { variant: "a_vie", viewers: 0, checkouts: 0, buyers: 0, cents: 0 },
  };
  for (const u of viewers) rows[paywallVariant(u)].viewers++;
  for (const u of new Set(events.checkouts)) if (viewers.has(u)) rows[paywallVariant(u)].checkouts++;
  for (const p of purchasesIn(snap, range)) {
    if (!p.first || !p.userId || !viewers.has(p.userId)) continue;
    const row = rows[paywallVariant(p.userId)];
    row.buyers++;
    row.cents += p.cents;
  }
  return [rows.mensuel, rows.a_vie];
}

// Test A/B des prix de bienvenue (12/12) : groupe A 9,99 / 20 / 40 €,
// groupe B 15 / 28 / 70 € (lib/pricing/plans.ts, priceGroup).
type PriceRow = { group: PriceGroup; viewers: number; checkouts: number; buyers: number; cents: number };

async function priceAbResult(snap: StripeSnapshot, now: number): Promise<PriceRow[] | null> {
  if (now <= PRICE_AB_START) return [];
  const end = Math.min(now, PRICE_AB_END);
  const range = { start: PRICE_AB_START, end };
  const events = await withTimeout(
    loadArmEvents(new Date(PRICE_AB_START).toISOString(), new Date(end).toISOString()).catch(() => null),
    20_000,
    null,
  ).then((r) => r.value);
  if (!events) return null;
  const viewers = new Set(events.viewers);
  const rows: Record<PriceGroup, PriceRow> = {
    a: { group: "a", viewers: 0, checkouts: 0, buyers: 0, cents: 0 },
    b: { group: "b", viewers: 0, checkouts: 0, buyers: 0, cents: 0 },
  };
  for (const u of viewers) rows[priceGroup(u)].viewers++;
  for (const u of new Set(events.checkouts)) if (viewers.has(u)) rows[priceGroup(u)].checkouts++;
  for (const p of purchasesIn(snap, range)) {
    if (!p.first || !p.userId) continue;
    const row = rows[priceGroup(p.userId)];
    row.buyers++;
    row.cents += p.cents;
  }
  return [rows.a, rows.b];
}

// Offre de sortie (12/12) : parmi ceux qui ont ouvert le paiement, la moitié
// voit l'Offre Découverte (6,99 €/semaine) en quittant le paiement.
type ExitRow = { variant: ExitOfferVariant; checkouts: number; buyers: number; cents: number };

async function exitAbResult(snap: StripeSnapshot, now: number): Promise<ExitRow[] | null> {
  if (now <= EXIT_OFFER.start) return [];
  const events = await withTimeout(
    loadArmEvents(new Date(EXIT_OFFER.start).toISOString(), new Date(now).toISOString()).catch(() => null),
    20_000,
    null,
  ).then((r) => r.value);
  if (!events) return null;
  const openers = new Set(events.checkouts);
  const rows: Record<ExitOfferVariant, ExitRow> = { offre: { variant: "offre", checkouts: 0, buyers: 0, cents: 0 }, rien: { variant: "rien", checkouts: 0, buyers: 0, cents: 0 } };
  for (const u of openers) rows[exitOfferVariant(u)].checkouts++;
  for (const p of purchasesIn(snap, { start: EXIT_OFFER.start, end: now })) {
    if (!p.first || !p.userId || !openers.has(p.userId)) continue;
    const row = rows[exitOfferVariant(p.userId)];
    row.buyers++;
    row.cents += p.cents;
  }
  return [rows.offre, rows.rien];
}

// Version « confiance » (22/12, lib/ab/trust.ts), parmi ceux qui voient la page des prix.
type TrustRow<V extends string = TrustVariant> = { variant: V; viewers: number; checkouts: number; buyers: number; cents: number };

// Titre de la page des prix (30/12, lib/ab/title.ts) : même lecture.
async function pageAbResult<V extends string>(snap: StripeSnapshot, now: number, start: number, variantOf: (userId: string) => V, arms: [V, V]): Promise<TrustRow<V>[] | null> {
  if (now <= start) return [];
  const events = await withTimeout(
    loadArmEvents(new Date(start).toISOString(), new Date(now).toISOString()).catch(() => null),
    20_000,
    null,
  ).then((r) => r.value);
  if (!events) return null;
  const viewers = new Set(events.viewers);
  const row = (variant: V): TrustRow<V> => ({ variant, viewers: 0, checkouts: 0, buyers: 0, cents: 0 });
  const rows = new Map<V, TrustRow<V>>(arms.map((v) => [v, row(v)]));
  for (const u of viewers) rows.get(variantOf(u))!.viewers++;
  for (const u of new Set(events.checkouts)) if (viewers.has(u)) rows.get(variantOf(u))!.checkouts++;
  for (const p of purchasesIn(snap, { start, end: now })) {
    if (!p.first || !p.userId || !viewers.has(p.userId)) continue;
    const r = rows.get(variantOf(p.userId))!;
    r.buyers++;
    r.cents += p.cents;
  }
  return arms.map((v) => rows.get(v)!);
}

function PageAbBlock<V extends string>({ title, start, labels, rows }: { title: string; start: number; labels: Record<V, string>; rows: TrustRow<V>[] | null }) {
  return (
    <Section title={title} subtitle={`Depuis le ${dateTime(start)} · la moitié des comptes chacun`}>
      {!rows ? (
        <p style={{ fontSize: 13, margin: 0, ...muted }}>Lecture des événements impossible pour l&apos;instant : recharge dans quelques minutes.</p>
      ) : rows.length === 0 ? (
        <p style={{ fontSize: 13, margin: 0, ...muted }}>Le test n&apos;a pas encore commencé.</p>
      ) : (
        <Card>
          <div style={{ overflowX: "auto" }}>
            <table className="cockpit-table" style={{ width: "100%", fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Version</th>
                  <th>Ont vu la page des prix</th>
                  <th>Ont ouvert le paiement</th>
                  <th>Ont payé</th>
                  <th>Encaissé</th>
                  <th>Par personne</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.variant}>
                    <td style={{ textAlign: "left", fontWeight: 600 }}>{labels[r.variant]}</td>
                    <td>{int(r.viewers)}</td>
                    <td>
                      {int(r.checkouts)} ({pct(r.viewers ? r.checkouts / r.viewers : null)})
                    </td>
                    <td>
                      {int(r.buyers)} ({pct(r.viewers ? r.buyers / r.viewers : null)})
                    </td>
                    <td>{euros(r.cents)}</td>
                    <td>{r.viewers ? euros(Math.round(r.cents / r.viewers), { decimals: true }) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, lineHeight: 1.55, margin: "10px 0 0", ...muted }}>
            Premier paiement seulement. Le chiffre qui tranche : ceux qui paient parmi ceux qui voient la page. Pas de verdict avant environ 300
            personnes par version : en dessous, l&apos;écart peut venir du hasard.
          </p>
        </Card>
      )}
    </Section>
  );
}

function ExitAbBlock({ rows }: { rows: ExitRow[] | null }) {
  return (
    <Section title={`Test A/B : ${EXIT_OFFER.name} à ${EXIT_OFFER.price}/semaine en quittant le paiement`} subtitle={`Depuis le ${dateTime(EXIT_OFFER.start)} · la moitié des comptes chacun`}>
      {!rows ? (
        <p style={{ fontSize: 13, margin: 0, ...muted }}>Lecture des événements impossible pour l&apos;instant : recharge dans quelques minutes.</p>
      ) : rows.length === 0 ? (
        <p style={{ fontSize: 13, margin: 0, ...muted }}>Le test n&apos;a pas encore commencé.</p>
      ) : (
        <Card>
          <div style={{ overflowX: "auto" }}>
            <table className="cockpit-table" style={{ width: "100%", fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Groupe</th>
                  <th>Ont ouvert le paiement</th>
                  <th>Ont payé</th>
                  <th>Encaissé</th>
                  <th>Par personne</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.variant}>
                    <td style={{ textAlign: "left", fontWeight: 600 }}>{r.variant === "offre" ? `Avec l'${EXIT_OFFER.name}` : "Sans offre (comme avant)"}</td>
                    <td>{int(r.checkouts)}</td>
                    <td>
                      {int(r.buyers)} ({pct(r.checkouts ? r.buyers / r.checkouts : null)})
                    </td>
                    <td>{euros(r.cents)}</td>
                    <td>{r.checkouts ? euros(Math.round(r.cents / r.checkouts), { decimals: true }) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, lineHeight: 1.55, margin: "10px 0 0", ...muted }}>
            Premier paiement seulement. L&apos;hebdo encaisse peu au départ mais se renouvelle chaque semaine : à relire après 4 semaines,
            avec les renouvellements et les résiliations (Abonnements et churn).
          </p>
        </Card>
      )}
    </Section>
  );
}

const GROUP_LABEL: Record<PriceGroup, string> = {
  a: `A · ${PLAN_PRICES.monthly.welcome}/mois, ${PLAN_PRICES.quarterly.welcome} les 3 mois, ${PLAN_PRICES.lifetime.welcome} à vie`,
  b: `B · ${PLAN_PRICES_B.monthly.welcome}/mois, ${PLAN_PRICES_B.quarterly.welcome} les 3 mois, ${PLAN_PRICES_B.lifetime.welcome} à vie`,
};

function PriceAbBlock({ rows }: { rows: PriceRow[] | null }) {
  return (
    <Section title="Test A/B des prix de bienvenue" subtitle={`Du ${dateTime(PRICE_AB_START)} au ${dateTime(PRICE_AB_END)} (terminé, prix A pour tous) · la moitié des comptes chacun, mêmes prix après les 10 minutes`}>
      {!rows ? (
        <p style={{ fontSize: 13, margin: 0, ...muted }}>Lecture des événements impossible pour l&apos;instant : recharge dans quelques minutes.</p>
      ) : rows.length === 0 ? (
        <p style={{ fontSize: 13, margin: 0, ...muted }}>Le test n&apos;a pas encore commencé.</p>
      ) : (
        <Card>
          <div style={{ overflowX: "auto" }}>
            <table className="cockpit-table" style={{ width: "100%", fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Groupe</th>
                  <th>Ont vu le paywall</th>
                  <th>Ont ouvert le paiement</th>
                  <th>Ont payé</th>
                  <th>Encaissé</th>
                  <th>Par personne</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.group}>
                    <td style={{ textAlign: "left", fontWeight: 600 }}>{GROUP_LABEL[r.group]}</td>
                    <td>{int(r.viewers)}</td>
                    <td>
                      {int(r.checkouts)} ({pct(r.viewers ? r.checkouts / r.viewers : null)})
                    </td>
                    <td>
                      {int(r.buyers)} ({pct(r.viewers ? r.buyers / r.viewers : null)})
                    </td>
                    <td>{euros(r.cents)}</td>
                    <td>{r.viewers ? euros(Math.round(r.cents / r.viewers), { decimals: true }) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, lineHeight: 1.55, margin: "10px 0 0", ...muted }}>
            Le chiffre qui tranche : l&apos;encaissé par personne qui voit le paywall (premier paiement seulement). Pas de verdict avant environ
            300 personnes par groupe : en dessous, l&apos;écart peut venir du hasard.
          </p>
        </Card>
      )}
    </Section>
  );
}

const VARIANT_LABEL: Record<PaywallVariant, string> = { mensuel: "A · onglet Mensuel (comme avant)", a_vie: "B · onglet À vie ouvert" };

function PaywallAbBlock({ rows }: { rows: AbRow[] | null }) {
  return (
    <Section title="Test A/B du paywall : onglet À vie ouvert par défaut" subtitle={`Depuis le ${dateTime(Date.parse(PAYWALL_TEST.startIso))} · la moitié des comptes chacun`}>
      {!rows ? (
        <p style={{ fontSize: 13, margin: 0, ...muted }}>Lecture des événements impossible pour l&apos;instant : recharge dans quelques minutes.</p>
      ) : (
        <Card>
          <div style={{ overflowX: "auto" }}>
            <table className="cockpit-table" style={{ width: "100%", fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Version</th>
                  <th>Ont vu le paywall</th>
                  <th>Ont ouvert le paiement</th>
                  <th>Ont payé</th>
                  <th>Encaissé</th>
                  <th>Par personne</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.variant}>
                    <td style={{ textAlign: "left", fontWeight: 600 }}>{VARIANT_LABEL[r.variant]}</td>
                    <td>{int(r.viewers)}</td>
                    <td>
                      {int(r.checkouts)} ({pct(r.viewers ? r.checkouts / r.viewers : null)})
                    </td>
                    <td>
                      {int(r.buyers)} ({pct(r.viewers ? r.buyers / r.viewers : null)})
                    </td>
                    <td>{euros(r.cents)}</td>
                    <td>{r.viewers ? euros(Math.round(r.cents / r.viewers), { decimals: true }) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, lineHeight: 1.55, margin: "10px 0 0", ...muted }}>
            Le chiffre qui tranche : l&apos;encaissé par personne. Pas de verdict avant environ 300 personnes par version : en dessous, l&apos;écart
            peut venir du hasard.
          </p>
        </Card>
      )}
    </Section>
  );
}

async function testResult(snap: StripeSnapshot, test: PriceTest, now: number) {
  const plannedEnd = test.start + test.plannedMs;
  const end = Math.min(now, plannedEnd, test.end ?? Infinity);
  if (end <= test.start) return { test, now, started: false as const };
  const testRange = { start: test.start, end };
  const controlRange = { start: test.start - (end - test.start), end: test.start };
  const [control, current] = await Promise.all([loadArm(snap, controlRange), loadArm(snap, testRange)]);
  return { test, now, started: true as const, control, current, finished: end >= plannedEnd || test.end !== null, snapAt: snap.computedAt };
}

function TestBlock(props: Awaited<ReturnType<typeof testResult>>) {
  const { test, now } = props;
  const plannedEnd = test.start + test.plannedMs;
  const status = test.end
    ? `Terminé le ${dateTime(test.end)}`
    : now < test.start
      ? `Commence le ${dateTime(test.start)}`
      : now < plannedEnd
        ? `En cours : ${Math.floor((now - test.start) / HOUR)} h sur ${Math.round(test.plannedMs / HOUR)} h`
        : `Durée prévue écoulée le ${dateTime(plannedEnd)} : à toi de décider (garder ou revenir aux anciens prix)`;

  return (
    <Section title={test.title} subtitle={`Début ${dateTime(test.start)} · ${status}`}>
      <Card title="Ce qui change">
        <div style={{ overflowX: "auto" }}>
          <table className="cockpit-table" style={{ width: "100%", fontSize: 13 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left" }}>Formule</th>
                <th>Avant</th>
                <th>Pendant le test</th>
              </tr>
            </thead>
            <tbody>
              {test.changes.map((c) => (
                <tr key={c.label}>
                  <td style={{ textAlign: "left", fontWeight: 600 }}>{c.label}</td>
                  <td>{c.before}</td>
                  <td style={{ fontWeight: 700 }}>{c.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      {props.started ? <Results {...props} /> : <p style={{ fontSize: 13, margin: "12px 0 0", ...muted }}>Les chiffres apparaîtront dès le début du test.</p>}
    </Section>
  );
}

function Results(props: Extract<Awaited<ReturnType<typeof testResult>>, { started: true }>) {
  const { control, current, finished, snapAt } = props;
  const before = statsFor(control, true);
  const during = statsFor(current, true);
  const beforeAll = statsFor(control, false);
  const duringAll = statsFor(current, false);
  if (!before || !during || !beforeAll || !duringAll) {
    return <p style={{ fontSize: 13, margin: "12px 0 0" }}>Lecture des visites trop lente pour l&apos;instant (base chargée) : recharge dans quelques minutes.</p>;
  }
  const prob = probabilityTestBetter(before, during);
  const verdict = verdictFor(before, during, prob, finished);
  const tone = TONES[verdict.tone];
  const hours = Math.round((current.range.end - current.range.start) / HOUR);

  return (
    <>
      <div
        role="status"
        style={{ marginTop: 14, padding: "16px 18px", borderRadius: 14, background: tone.bg, border: `1.5px solid ${tone.border}` }}
      >
        <p style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>
          <span aria-hidden>{tone.icon} </span>
          {finished ? "Verdict : " : ""}
          {verdict.title.charAt(0).toUpperCase() + verdict.title.slice(1)}
        </p>
        <p style={{ margin: "6px 0 0", fontSize: 13.5, lineHeight: 1.5 }}>{verdict.detail}</p>
      </div>

      <div style={{ marginTop: 14 }}>
        <KpiGrid>
          <Kpi
            hero
            accent="green"
            label="Revenu par personne qui voit le paywall"
            value={during.rpvCents !== null ? euros(Math.round(during.rpvCents), { decimals: true }) : "—"}
            sub={`Avant : ${before.rpvCents !== null ? euros(Math.round(before.rpvCents), { decimals: true }) : "—"}`}
            definition="1ers paiements encaissés (abonnements et achats à vie) ÷ personnes qui ont vu la page Premium, hors offre 48 h par email."
            source="Stripe (paiements) et événements paywall_viewed"
          />
          <Kpi
            accent="blue"
            label="Conversion"
            value={pct(during.conversion)}
            sub={`Avant : ${pct(before.conversion)}`}
            definition="Nouveaux payants ÷ personnes qui ont vu la page Premium, hors offre 48 h par email."
            source="Stripe et événements paywall_viewed"
          />
          <Kpi
            accent="violet"
            label="Panier moyen"
            value={during.aovCents !== null ? euros(Math.round(during.aovCents), { decimals: true }) : "—"}
            sub={`Avant : ${before.aovCents !== null ? euros(Math.round(before.aovCents), { decimals: true }) : "—"}`}
            definition="Montant moyen du 1er paiement des nouveaux payants."
            source="Stripe"
          />
          <Kpi
            accent="amber"
            label="Encaissé (1ers paiements)"
            value={euros(during.revenueCents)}
            sub={`Avant : ${euros(before.revenueCents)}`}
            definition="Somme des 1ers paiements des nouveaux payants pendant la période, hors offre 48 h par email."
            source="Stripe"
          />
        </KpiGrid>
      </div>

      <ArmTable title={`Paywall seul (hors offre 48 h par email) · ${hours} h avant / ${hours} h de test`} before={before} during={during} />
      <ArmTable title="Tout le monde (offre 48 h par email comprise)" before={beforeAll} during={duringAll} />

      <p style={{ fontSize: 12, lineHeight: 1.55, margin: "10px 0 0", maxWidth: "90ch", ...muted }}>
        Méthode : test du {dateTime(current.range.start)} au {dateTime(current.range.end)}, comparé au {dateTime(control.range.start)} →{" "}
        {dateTime(control.range.end)}. Les personnes qui avaient une offre 48 h par email ouverte (prix à part) sont mises de côté pour juger les prix du
        paywall. La probabilité vient de 4 000 tirages (taux de paiement et panier moyen tirés des vrais chiffres) ; on tranche sous 10 % ou
        au-dessus de 90 %. Les deux périodes ne tombent pas les mêmes jours de la semaine. Le revenu des renouvellements (un mensuel plus cher
        renouvelle-t-il autant ?) ne se verra qu&apos;au bout d&apos;un mois. Paiements Stripe relus toutes les 30 min (dernière lecture{" "}
        {dateTime(snapAt)}), visites toutes les 10 min.
      </p>
    </>
  );
}

function ArmTable({ title, before, during }: { title: string; before: ArmStats; during: ArmStats }) {
  const money = (c: number | null) => (c === null ? "—" : euros(Math.round(c), { decimals: true }));
  const diff = (a: number | null, b: number | null) => {
    if (a === null || b === null || a === 0) return "—";
    const d = Math.round(((b - a) / a) * 100);
    return `${d > 0 ? "+" : ""}${d} %`;
  };
  const rows: { label: string; a: string; b: string; d: string }[] = [
    { label: "Personnes qui voient le paywall", a: int(before.viewers), b: int(during.viewers), d: diff(before.viewers, during.viewers) },
    { label: "Paiements ouverts (page Stripe)", a: int(before.checkouts), b: int(during.checkouts), d: diff(before.checkouts, during.checkouts) },
    { label: "Nouveaux payants", a: int(before.buyers), b: int(during.buyers), d: diff(before.buyers, during.buyers) },
    { label: "Conversion", a: pct(before.conversion), b: pct(during.conversion), d: diff(before.conversion, during.conversion) },
    { label: "Encaissé (1ers paiements)", a: euros(before.revenueCents), b: euros(during.revenueCents), d: diff(before.revenueCents, during.revenueCents) },
    { label: "Revenu par personne qui voit le paywall", a: money(before.rpvCents), b: money(during.rpvCents), d: diff(before.rpvCents, during.rpvCents) },
    { label: "Panier moyen", a: money(before.aovCents), b: money(during.aovCents), d: diff(before.aovCents, during.aovCents) },
    ...PLANS.map((p) => ({
      label: `dont ${PLAN_LABELS[p]}`,
      a: `${int(before.byPlan[p].count)} · ${euros(before.byPlan[p].cents)}`,
      b: `${int(during.byPlan[p].count)} · ${euros(during.byPlan[p].cents)}`,
      d: "",
    })),
    { label: "Montées en gamme (Premium → Auto)", a: `${int(before.upgrades.count)} · ${euros(before.upgrades.cents)}`, b: `${int(during.upgrades.count)} · ${euros(during.upgrades.cents)}`, d: "" },
  ];
  return (
    <div className="cockpit-card" style={{ marginTop: 14, overflowX: "auto" }}>
      <h3 style={{ fontSize: 13.5, fontWeight: 700, margin: "0 0 10px" }}>{title}</h3>
      <table className="cockpit-table" style={{ width: "100%", fontSize: 13 }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left" }}>Indicateur</th>
            <th>Avant</th>
            <th>Test</th>
            <th>Écart</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label} style={r.label.startsWith("dont") ? muted : undefined}>
              <td style={{ textAlign: "left", fontWeight: r.label.startsWith("dont") ? 400 : 600, paddingLeft: r.label.startsWith("dont") ? 18 : undefined }}>{r.label}</td>
              <td>{r.a}</td>
              <td style={{ fontWeight: 700 }}>{r.b}</td>
              <td>{r.d}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Test des funnels d'inscription (lib/ab/funnel.ts) : 4 funnels du 16 au
// 21/12, puis 2. Cohorte = comptes créés pendant le test, rangés dans le funnel
// qu'ils ont réellement vu (funnelSeen). Premier paiement seulement.
type FunnelRow = { group: FunnelGroup; accounts: number; onboarded: number; viewers: number; checkouts: number; buyers: number; cents: number };

async function funnelAbResult(snap: StripeSnapshot, now: number): Promise<FunnelRow[] | null> {
  const start = Date.parse(FUNNEL_AB_START);
  if (now < start) return [];
  const db = createAdminClient();
  const { data, error } = await withTimeout(
    Promise.resolve(db.from("profiles").select("id, created_at, onboarding_completed").gte("created_at", FUNNEL_AB_START).lt("created_at", FUNNEL_AB_END).limit(20000)).then((r) => r, () => null),
    20_000,
    null,
  ).then((r) => r.value ?? { data: null, error: true });
  if (error || !data) return null;
  const events = await withTimeout(loadArmEvents(FUNNEL_AB_START, new Date(now).toISOString()).catch(() => null), 20_000, null).then((r) => r.value);
  if (!events) return null;
  const rows = {} as Record<FunnelGroup, FunnelRow>;
  for (const g of FUNNEL_GROUPS) rows[g] = { group: g, accounts: 0, onboarded: 0, viewers: 0, checkouts: 0, buyers: 0, cents: 0 };
  const cohort = new Map<string, FunnelGroup>();
  for (const p of data as { id: string; created_at: string; onboarding_completed: boolean | null }[]) {
    const group = funnelSeen(p.id, p.created_at);
    cohort.set(p.id, group);
    const row = rows[group];
    row.accounts++;
    if (p.onboarding_completed) row.onboarded++;
  }
  for (const u of new Set(events.viewers)) if (cohort.has(u)) rows[cohort.get(u)!].viewers++;
  for (const u of new Set(events.checkouts)) if (cohort.has(u)) rows[cohort.get(u)!].checkouts++;
  for (const p of purchasesIn(snap, { start, end: now })) {
    if (!p.first || !p.userId || !cohort.has(p.userId)) continue;
    const row = rows[cohort.get(p.userId)!];
    row.buyers++;
    row.cents += p.cents;
  }
  return FUNNEL_GROUPS.map((g) => rows[g]);
}

function FunnelAbBlock({ rows }: { rows: FunnelRow[] | null }) {
  return (
    <Section title="Test des funnels d'inscription" subtitle={`Depuis le ${dateTime(Date.parse(FUNNEL_AB_START))} · 4 funnels jusqu'au 21/12, puis 2 (actuel et 31 octobre), une moitié des nouveaux comptes chacun · fin le 30/12`}>
      {!rows ? (
        <p style={{ fontSize: 13, margin: 0, ...muted }}>Lecture impossible pour l&apos;instant : recharge dans quelques minutes.</p>
      ) : rows.length === 0 ? (
        <p style={{ fontSize: 13, margin: 0, ...muted }}>Le test n&apos;a pas encore commencé.</p>
      ) : (
        <Card>
          <div style={{ overflowX: "auto" }}>
            <table className="cockpit-table" style={{ width: "100%", fontSize: 13 }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left" }}>Funnel</th>
                  <th>Inscrits</th>
                  <th>Onboarding fini</th>
                  <th>Ont vu le paywall</th>
                  <th>Ont ouvert le paiement</th>
                  <th>Ont payé</th>
                  <th>Encaissé</th>
                  <th>Par inscrit</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.group}>
                    <td style={{ textAlign: "left", fontWeight: 600 }}>{FUNNEL_LABELS[r.group]}</td>
                    <td>{int(r.accounts)}</td>
                    <td>
                      {int(r.onboarded)} ({pct(r.accounts ? r.onboarded / r.accounts : null)})
                    </td>
                    <td>
                      {int(r.viewers)} ({pct(r.accounts ? r.viewers / r.accounts : null)})
                    </td>
                    <td>
                      {int(r.checkouts)} ({pct(r.accounts ? r.checkouts / r.accounts : null)})
                    </td>
                    <td>
                      {int(r.buyers)} ({pct(r.accounts ? r.buyers / r.accounts : null)})
                    </td>
                    <td>{euros(r.cents)}</td>
                    <td>{r.accounts ? euros(Math.round(r.cents / r.accounts), { decimals: true }) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: 12, lineHeight: 1.55, margin: "10px 0 0", ...muted }}>
            Les pourcentages sont rapportés aux inscrits du funnel. Avec environ 6 inscrits par jour, chaque funnel compte peu de comptes : lis les
            étapes (onboarding, paywall) avant le paiement, qui demande bien plus de volume pour être fiable. Premier paiement seulement.
          </p>
        </Card>
      )}
    </Section>
  );
}
