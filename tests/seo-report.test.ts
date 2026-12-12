import assert from "node:assert/strict";
import { buildSeoReport } from "../src/lib/seo/seoReport";
import type { DayTotals, PageDelta } from "../src/lib/seo/seoLoop";

const days: DayTotals[] = [10, 10, 10, 6, 6, 6, 9].map((v, i) => ({ date: `2026-12-0${i + 1}`, clicks: v, impressions: v * 100, position: 9 }));
const row = (o: Partial<PageDelta>): PageDelta => ({ page: "https://www.stageio.fr/guides/x", clicks: 5, impressions: 300, position: 12, type: "guides/*", prevClicks: 5, prevImpressions: 300, ctr: 0.016, ...o });
const r = buildSeoReport(days, [row({ page: "https://www.stageio.fr/guides/perd", clicks: 1, prevClicks: 9, position: 5, ctr: 0.003 }), row({})], "13 décembre");
assert.match(r.title, /Retour SEO du 13 décembre : impressions −40,0 %/);
assert.ok(r.detail.includes("/guides/perd (9 puis 1)"));
assert.ok(r.detail.includes("À pousser") && r.detail.includes("Titre à revoir"));
assert.ok(r.detail.includes("« lance »"));
// Pas assez de jours : pas de pourcentage inventé.
const few = buildSeoReport(days.slice(0, 3), [], "13 décembre");
assert.equal(few.title, "Retour SEO du 13 décembre");
console.log("seo-report ok");
