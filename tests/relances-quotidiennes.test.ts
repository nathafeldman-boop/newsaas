// Relances quotidiennes (25/10) : la série Premium envoie toujours le même
// email (le n°1), et le panier abandonné ne vise que les vrais paiements
// non finalisés de Stageio.
// Lancer : npx tsx --tsconfig tsconfig.json tests/relances-quotidiennes.test.ts
import assert from "node:assert/strict";
import { compactCatalog, parisDeadline, renderSeriesEmail } from "../src/lib/campaigns/serieVente";
import { FLASH_OFFER, lifetimeOfferFor } from "../src/lib/pricing/plans";
import { countForProfile } from "../src/lib/campaigns/relanceOffres";
import { attributeEmailRevenue } from "../src/lib/admin/emailRevenue";
import { abandonedUsers, alreadyReminded } from "../src/lib/campaigns/relanceCheckoutDaily";
import { CHECKOUT_DAILY_EVENT, SALES_SERIES_EVENT } from "../src/lib/campaigns/serieEvents";
import type { CampaignProfile } from "../src/lib/campaigns/relanceOffres";

const H = 3_600_000;
const D = 24 * H;
const NOW = Date.parse("2026-10-26T09:00:00Z");

// Même email à chaque envoi, quel que soit le numéro ; jamais la promo terminée.
const profile = {
  id: "u1", email: "lea@example.com", full_name: "Léa Martin", city: null, sectors: [], looking_for: ["alternance"],
  subscription_status: null, total_paid_cents: 0, notify_new_offers: true, search_completed_at: null, inactive_campaign_emails_sent: 0,
  created_at: new Date(NOW - 10 * D).toISOString(), last_active_at: null, current_period_end: null,
} as unknown as CampaignProfile & { current_period_end: string | null };
const catalog = { offers: [] };
const first = renderSeriesEmail(profile, 1, catalog, NOW);
for (const step of [2, 3, 4, 5]) {
  const e = renderSeriesEmail(profile, step, catalog, NOW);
  assert.equal(e.subject, first.subject, `envoi n°${step}`);
  assert.ok(e.html.includes(`serie-premium-${step}`), "le lien garde son numéro pour les statistiques");
}
assert.ok(!/30&nbsp;€|jusqu'à cette nuit/.test(first.html), "la promo du 24/10 est terminée");

// Panier abandonné : relancé entre 1 h et 7 jours après sa tentative, jamais s'il a payé.
const s = (userId: string, agoMs: number, status: "open" | "expired" | "complete" = "expired", paid = false) => ({ userId, created: NOW - agoMs, status, paid });
assert.deepEqual(
  abandonedUsers(
    [
      s("abandon-hier", D),
      s("trop-recent", 20 * 60_000, "open"),
      s("a-paye", 2 * D),
      s("a-paye", D, "complete", true),
      s("trop-vieux", 8 * D),
      s("deux-essais", 3 * D),
      s("deux-essais", 2 * D),
    ],
    NOW,
  ).sort(),
  ["abandon-hier", "deux-essais"],
);

// Une seule relance par paiement abandonné (21/12) ; une ancienne ne compte plus.
{
  const e = (user_id: string, agoMs: number, event_type = CHECKOUT_DAILY_EVENT) => ({ user_id, event_type, created_at: new Date(NOW - agoMs).toISOString() });
  assert.deepEqual([...alreadyReminded([e("hier", D), e("en-novembre", 45 * D), e("serie", D, SALES_SERIES_EVENT)], NOW)], ["hier"]);
}

// Catalogue compact (en cache) : mêmes nombres que le catalogue complet.
{
  const o = (i: number, contract_type: "alternance" | "stage", sector: string | null, location: string) => ({
    id: `o${i}`, title: `Offre ${i}`, company: "X", contract_type, sector, location, created_at: new Date(NOW - i * H).toISOString(),
  });
  const full = { offers: [o(1, "alternance", "Commerce", "69 - Lyon 3e"), o(2, "alternance", "Commerce", "69 - Lyon 3e"), o(3, "stage", "Commerce", "69 - Lyon 3e"), o(4, "alternance", "Informatique", "75 - Paris"), o(5, "alternance", "Commerce", "Villeurbanne")] };
  const compact = compactCatalog(full);
  assert.equal(compact.offers.length, 4);
  const lyon = { ...profile, city: "Lyon", sectors: ["Commerce"] } as typeof profile;
  assert.equal(countForProfile(compact, lyon).matching, countForProfile(full, lyon).matching);
  assert.equal(countForProfile(compact, profile).matching, countForProfile(full, profile).matching);
}

// Ce que rapporte chaque e-mail : paiement rattaché au dernier e-mail des 48 h, au jour de l'e-mail.
{
  const day1 = Date.parse("2026-10-24T08:00:00Z");
  const day2 = Date.parse("2026-10-25T08:00:00Z");
  const rows = attributeEmailRevenue(
    [
      { userId: "a", at: day1, source: "serie" },
      { userId: "a", at: day2, source: "panier" },
      { userId: "b", at: day1, source: "serie" },
      { userId: "c", at: day1, source: "serie" },
    ],
    [
      { userId: "a", at: day2 + 2 * H, cents: 799 }, // dernier e-mail : le panier du 25
      { userId: "b", at: day1 + 3 * H, cents: 3000 }, // série du 24
      { userId: "c", at: day1 + 3 * D, cents: 799 }, // trop tard : non attribué
      { userId: "z", at: day1, cents: 799 }, // aucun e-mail
    ],
    ["serie", "panier"],
    ["2026-10-24", "2026-10-25"],
  );
  assert.deepEqual(rows[0].bySource.serie, { sent: 3, payers: 1, cents: 3000 });
  assert.deepEqual(rows[1].bySource.panier, { sent: 1, payers: 1, cents: 799 });
  assert.deepEqual(rows[1].bySource.serie, { sent: 0, payers: 0, cents: 0 });
}

console.log("relances-quotidiennes : OK");

// Offre 48 h (28/10) : l'envoi qui l'ouvre donne la vraie heure de fin, le suivant la rappelle ; jamais de prix barré.
{
  const SEND = Date.parse("2026-10-28T17:30:00Z"); // mercredi 18 h 30 à Paris
  const ends = SEND + FLASH_OFFER.windowMs;
  assert.deepEqual(parisDeadline(ends, SEND), { long: "vendredi 30 octobre à 18\u00a0h\u00a030", short: "vendredi à 18\u00a0h\u00a030" });
  assert.equal(parisDeadline(ends, SEND + D).short, "demain à 18\u00a0h\u00a030");
  assert.equal(parisDeadline(ends, SEND + 2 * D - 3 * H).short, "ce soir à 18\u00a0h\u00a030");
  assert.equal(parisDeadline(Date.parse("2026-10-30T08:00:59Z"), SEND).long, "vendredi 30 octobre à 9\u00a0h", "arrondi à la minute inférieure");

  const opening = renderSeriesEmail(profile, 1, catalog, SEND, 0, ends);
  assert.ok(opening.subject.includes("48 h rien que pour toi"), opening.subject);
  assert.ok(opening.html.includes("vendredi 30 octobre à 18\u00a0h\u00a030"));
  assert.ok(opening.html.includes("30&nbsp;€") && opening.html.includes("7,99&nbsp;€/mois"));
  assert.ok(!/line-through|au lieu de|baisse|−/.test(opening.html), "ni prix barré ni baisse annoncée");

  const reminder = renderSeriesEmail(profile, 2, catalog, SEND + D - 6 * H, 0, ends);
  assert.ok(reminder.subject.includes("se termine demain à 18\u00a0h\u00a030"), reminder.subject);
  // Moins d'une heure avant la fin, ou après : l'email habituel.
  assert.equal(renderSeriesEmail(profile, 3, catalog, ends - 30 * 60_000, 0, ends).subject, renderSeriesEmail(profile, 3, catalog, ends - 30 * 60_000).subject);

  // Paywall : 30 € pendant l'offre du compte, sans prix barré ; rien après.
  // Depuis l'email du 5/11, l'offre montre aussi l'Auto à vie à 63,23 €.
  assert.deepEqual(lifetimeOfferFor(ends, SEND + H), { kind: "flash", price: "30 €", endsAt: ends, strike: null, badge: "Offre de l'email", autoPrice: "63,23 €" });
  assert.equal(lifetimeOfferFor(ends, ends), null);
  assert.equal(lifetimeOfferFor(null, SEND), null);
}

