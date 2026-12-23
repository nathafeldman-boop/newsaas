// Lancer : npx tsx tests/smic.test.ts
import assert from "node:assert/strict";
import { GUIDES } from "../src/lib/guides/guidesData";
import { LISTED_METIERS } from "../src/lib/seo/metiers";
import { APPRENTICE_RATES, SMIC_MONTHLY_GROSS, formatEuros } from "../src/lib/salary/legalRates";

// SMIC du 1er décembre 2026 (décret n° 2026-1082).
assert.equal(SMIC_MONTHLY_GROSS, 1897.35);

// Aucun montant de l'ancien SMIC (juin 2026) ne reste écrit en dur.
const old = ["", "0.27", "0.43", "0.51", "0.53"].map((r) => formatEuros(1867.02 * (Number(r) || 1), 0));
const text = JSON.stringify(GUIDES).replace(/[\u00a0\u202f]/g, " ");
for (const amount of old) assert.ok(!text.includes(amount.replace(/[\u00a0\u202f]/g, " ")), amount);
assert.ok(text.includes(formatEuros(SMIC_MONTHLY_GROSS * APPRENTICE_RATES["18to20"][1], 0)));

// Les réponses propres aux métiers ne contiennent pas de doublon de question.
const questions = LISTED_METIERS.flatMap((m) => m.faq ?? []).map((f) => f.q);
assert.equal(new Set(questions).size, questions.length);
assert.equal(questions.length, 7);

console.log("smic : ok");
