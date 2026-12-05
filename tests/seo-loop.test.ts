import assert from "node:assert/strict";
import { compareWeeks, pageType, summarizeByType } from "../src/lib/seo/seoLoop";

assert.equal(pageType("https://www.stageio.fr/"), "accueil");
assert.equal(pageType("https://www.stageio.fr/stage-de-3e/meaux"), "stage-de-3e/*");
assert.equal(pageType("https://www.stageio.fr/offres/chef-h-f-x-0eab968b-b774-4f73-a0f1-a5aa183f0410"), "fiche offre");
const rows = compareWeeks(
  [{ page: "https://www.stageio.fr/stage-de-3e/meaux", clicks: 10, impressions: 100, position: 5 }],
  [{ page: "https://www.stageio.fr/stage-de-3e/meaux", clicks: 4, impressions: 80, position: 7 }],
);
assert.equal(rows[0].prevClicks, 4);
assert.equal(summarizeByType(rows)[0].ctr, 0.1);
console.log("seo-loop: ok");
