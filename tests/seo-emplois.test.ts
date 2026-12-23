// Import pour Google seulement (27/11) : CDI/CDD avec ou sans expérience,
// par département et par jour, marqués seo_only ; le flux débutants
// écrit seo_only = false.
// Lancer : npx tsx --tsconfig tsconfig.json tests/seo-emplois.test.ts
import assert from "node:assert/strict";
import { emploisQueries, seoDayIndex, seoSliceIndex, SEO_MAX_NEW_PER_RUN, SEO_PERIOD_MS, SEO_READ_DAYS, SEO_SLICES } from "../src/lib/franceTravail/emploisSync";
import { toOfferRows } from "../src/lib/franceTravail/sync";
import { DEPARTEMENTS } from "../src/lib/seo/departements";
import { SEO_SITEMAP_BUCKETS } from "../src/lib/offers/sitemapOffers";
import { SITEMAP_FILES } from "../src/lib/seo/sitemapXml";
import type { FranceTravailJob } from "../src/lib/franceTravail/client";

const now = Date.parse("2026-11-28T10:37:00Z");
const day = seoDayIndex(now);
assert.ok(day >= 0 && day < SEO_READ_DAYS);
const queries = emploisQueries("seo", now);
assert.equal(queries.length, DEPARTEMENTS.filter((_, i) => i % SEO_SLICES === seoSliceIndex(now)).length * 2);
for (const q of queries) {
  assert.equal(q.experience, undefined, "pas de filtre d'expérience");
  assert.ok(q.departement);
  assert.equal(Date.parse(q.maxCreationDate!) - Date.parse(q.minCreationDate!), 86_400_000);
}
// Les passages (toutes les 6 h) parcourent tous les jours et toutes les tranches.
const ticks = Array.from({ length: SEO_READ_DAYS * SEO_SLICES }, (_, k) => now + k * SEO_PERIOD_MS);
assert.equal(new Set(ticks.map((t) => seoDayIndex(t))).size, SEO_READ_DAYS);
assert.equal(new Set(ticks.map((t) => `${seoDayIndex(t)}-${seoSliceIndex(t)}`)).size, SEO_READ_DAYS * SEO_SLICES);
// Petite dose : au plus 1 200 nouvelles fiches par jour (hors dernière page), et
// tous les départements passent à leur tour en premier de leur tranche.
assert.ok((SEO_MAX_NEW_PER_RUN * 86_400_000) / SEO_PERIOD_MS <= 1_200);
const firsts = Array.from({ length: SEO_READ_DAYS * SEO_SLICES * 25 }, (_, k) => emploisQueries("seo", now + k * SEO_PERIOD_MS)[0].departement);
assert.equal(new Set(firsts).size, DEPARTEMENTS.length);
// Le flux débutants garde son filtre.
assert.ok(emploisQueries("full", now).every((q) => q.experience === "1"));

const job: FranceTravailJob = {
  id: "300XYZ",
  intitule: "Comptable confirmé (H/F)",
  description: "Tenue de la comptabilité, 3 ans d'expérience.",
  dateCreation: "2026-11-27T09:00:00Z",
  lieuTravail: { libelle: "69 - Lyon 3e" },
  origineOffre: { urlOrigine: "https://candidat.francetravail.fr/offres/recherche/detail/300XYZ" },
  typeContrat: "CDI",
};
const t = new Date(now).toISOString();
assert.equal(toOfferRows([job], t, { emploi: true, seoOnly: true })[0].seo_only, true);
assert.equal(toOfferRows([job], t, { emploi: true })[0].seo_only, false);
const alt = { ...job, id: "300ALT", intitule: "Comptable en alternance (H/F)" };
assert.equal("seo_only" in toOfferRows([alt], t)[0], false, "synchros alternance/stage inchangées");

assert.equal(SEO_SITEMAP_BUCKETS.length, 16);
assert.equal(SITEMAP_FILES.filter((f) => f.startsWith("/sitemap-emplois-")).length, 16);
console.log("seo-emplois : ok");

// Grands départements : la journée se redécoupe en deux moitiés jointives.
import { splitWindow } from "../src/lib/franceTravail/emploisSync";
const q0 = queries[0];
const halves = splitWindow(q0)!;
assert.equal(halves[0].minCreationDate, q0.minCreationDate);
assert.equal(halves[0].maxCreationDate, halves[1].minCreationDate);
assert.equal(halves[1].maxCreationDate, q0.maxCreationDate);
assert.equal(halves[0].departement, q0.departement);
console.log("seo-emplois (découpage) : ok");
