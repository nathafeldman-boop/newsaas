// Lancer : npx tsx tests/pages-metier.test.ts
import assert from "node:assert/strict";
import { buildIndex } from "../src/lib/seo/programmaticIndex";
import { buildProgrammaticModel } from "../src/lib/seo/programmaticPage";

const now = Date.parse("2026-12-23T12:00:00Z");
const rows = ["Assistant dentaire H/F", "Commis de cuisine"].flatMap((title, t) =>
  Array.from({ length: 6 }, (_, i) => ({ id: `${t}-${i}`, title, company: `Employeur ${i}`, location: "69 - Lyon 5e Arrondissement", salary: null, published_at: "2026-12-22T10:00:00Z", source: "france_travail" })));
const alternance = buildIndex("alternance", rows as never, now);
const stage = buildIndex("stage", rows as never, now);
const flat = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

const dentaire = buildProgrammaticModel(alternance, stage, "assistant-dentaire")!;
assert.equal(dentaire.h1, "Alternance assistant dentaire");
assert.ok(dentaire.faq.some((f) => flat(f.a).includes("(1 708 € brut par mois à temps plein)")));

const cuisine = buildProgrammaticModel(alternance, stage, "cuisinier")!;
assert.equal(cuisine.h1, "Alternance cuisinier et commis de cuisine");
assert.ok(cuisine.faq.some((f) => flat(f.a).includes("664 € brut par mois à 16-17 ans")));

// Règles d'alternance : ni sur les pages stage, ni répétées sur chaque ville.
for (const other of [buildProgrammaticModel(stage, alternance, "cuisinier"), buildProgrammaticModel(alternance, stage, "cuisinier", "lyon")])
  if (other) assert.ok(!other.faq.some((f) => f.q.includes("apprenti mineur")));
if (process.env.AFFICHE) for (const m of [dentaire, cuisine]) console.log(m.title, m.faq);
console.log("pages-metier : ok");
