import assert from "node:assert/strict";
import { hiringOrganizationName, isJobPostingEligible, isStageOver, isUnverifiedSeoOffer, jobBaseSalary } from "../src/lib/seo/jobPosting";
import { cleanJobTitle } from "../src/lib/seo/cleanJobTitle";

const text = "Description complète du poste. ".repeat(10);
const ok = (o: object) => isJobPostingEligible({ source: "france_travail", description: text, ...o } as never);
assert.equal(ok({}), true);
assert.equal(ok({ source: "annuaire_entreprises" }), false, "pas d'offre : Google interdit JobPosting");
assert.equal(ok({ source: "adzuna" }), false);
assert.equal(ok({ description: "Non renseigné" }), false);
assert.equal(ok({ duration: "1 semaine disponible, du  1 février 2026 au  5 février 2026" }), false);
assert.equal(isStageOver("1 semaine disponible, du  1 février 2027 au  5 février 2027", Date.parse("2026-12-24")), false);
assert.equal(hiringOrganizationName("Entreprise non communiquée"), "confidential");
const seo = (days: number, seo_only = true) => isUnverifiedSeoOffer({ seo_only, last_seen_at: new Date(Date.now() - days * 86_400_000).toISOString() } as never);
assert.deepEqual([seo(3), seo(12), seo(12, false)], [false, true, false]);
assert.equal(hiringOrganizationName("Enedis"), "Enedis");
assert.deepEqual(jobBaseSalary("Mensuel de 1809.57 Euros à 1911.0 Euros - De 12.31 à 13 € par heure")?.value, { "@type": "QuantitativeValue", minValue: 1809.57, maxValue: 1911, unitText: "MONTH" });
assert.equal(jobBaseSalary("Horaire de 12.31 Euros")?.value.unitText, "HOUR");
assert.equal(jobBaseSalary("Annuel de 10.0 Euros"), undefined);
assert.equal(cleanJobTitle("2026.34 Offre de stage 3ème"), "Offre de stage 3ème");
assert.equal(cleanJobTitle("SERVEUR / SERVEUSE (H/F)"), "Serveur / serveuse");
console.log("job-posting : OK");

// Fiches scolaires : ville et niveau, jamais /offres/stage_scolaire (404).
import { schoolOfferLinks } from "../src/lib/schoolStage/offerLinks";
assert.equal(schoolOfferLinks({ location: "31 - TOULOUSE", school_levels: ["seconde"] } as never).city?.path, "/stage-de-seconde/toulouse");
assert.equal(schoolOfferLinks({ location: "974 - ST DENIS", school_levels: ["3e"] } as never).city, null);
