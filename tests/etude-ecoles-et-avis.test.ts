import assert from "node:assert/strict";
import { buildSchoolAdsStudy } from "@/lib/seo/schoolAdsStudy";
import { MIN_REVIEWS_FOR_AVERAGE, reviewStatsOf } from "@/lib/reviews/publicStats";

const row = (i: number, school: boolean, company = school ? "CFA Exemple" : "Boulangerie Dupont") => ({
  id: String(i), title: "Vendeur en alternance", company, location: "75 - Paris", is_school_ad: school,
});
const study = buildSchoolAdsStudy([
  ...Array.from({ length: 60 }, (_, i) => row(i, true)),
  ...Array.from({ length: 10 }, (_, i) => row(100 + i, true, "Entreprise non communiquée")),
  ...Array.from({ length: 30 }, (_, i) => row(200 + i, false)),
]);
assert.equal(study.total, 100);
assert.equal(study.pct, 60); // annonceur masqué : pas compté comme école
assert.equal(study.advertisers, 1);
assert.equal(study.top10Pct, 100);
assert.equal(study.regions[0]?.pct, 60);
assert.equal(study.metiers[0]?.total, 100);
assert.equal(buildSchoolAdsStudy([]).pct, 0);

// Note moyenne : rien sous le seuil, puis tous les avis comptent, bons ou mauvais.
assert.equal(reviewStatsOf(Array.from({ length: MIN_REVIEWS_FOR_AVERAGE - 1 }, () => ({ rating: 5 }))).average, null);
const mixed = Array.from({ length: MIN_REVIEWS_FOR_AVERAGE }, (_, i) => ({ rating: i % 2 ? 5 : 1 }));
assert.deepEqual(reviewStatsOf(mixed), { count: MIN_REVIEWS_FOR_AVERAGE, average: 3 });
console.log("étude écoles et avis : OK");
