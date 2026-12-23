import assert from "node:assert/strict";
import { cleanCompanyName } from "../src/lib/adzuna/mapOffer";
import { buildIndex } from "../src/lib/seo/programmaticIndex";
import { publishedBy } from "../src/lib/seo/programmaticPage";
import { isRecruiter, isSchool } from "../src/lib/seo/schools";

for (const name of ["Stage", "STAGE", "service rh", "France Travail", "YouSchool", "Walter Learning", "TKL FORMA", "DGBOOST", "Aurlom BTS+ Paris", "Formaposte Sud-Est", "Entreprise non communiquée", ""])
  assert.equal(isRecruiter(name), false, name);
for (const name of ["AIRBUS", "THALES", "BOULANGERIE ANGE", "GEIQ SAGE", "CARREFOUR", "Entreprise Dupont", "Vitalliance", "SNCF", "BACKSTAGE"])
  assert.equal(isRecruiter(name), true, name);
assert.equal(isSchool("Stage"), true);

const row = (id: string, company: string) => ({ id, title: "Vendeur en alternance", company, location: "69 - Lyon 5e Arrondissement", salary: null, published_at: "2026-12-22T10:00:00Z", source: "france_travail" });
const now = Date.parse("2026-12-23T12:00:00Z");
const mixed = buildIndex("alternance", [row("1", "Stage"), row("2", "YouSchool"), row("3", "BOULANGERIE ANGE")] as never, now).cities["lyon"];
assert.equal(mixed.count, 3);
assert.deepEqual(mixed.topCompanies.map((c) => c.name), ["BOULANGERIE ANGE"]);
assert.equal(publishedBy(mixed), ", publiées par 1 entreprise");
const none = buildIndex("alternance", [row("1", "Stage"), row("2", "YouSchool"), row("3", "ISCOD")] as never, now).cities["lyon"];
assert.equal(publishedBy(none), "");
// Les offres des entreprises passent avant celles des écoles, sans rien supprimer.
assert.deepEqual(mixed.ids, ["1", "3", "2"]);
const flagged = buildIndex("alternance", [{ ...row("1", "Entreprise non communiquée"), is_school_ad: true }, row("2", "CARREFOUR"), row("3", "AIRBUS")] as never, now).cities["lyon"];
assert.deepEqual(flagged.ids, ["2", "3", "1"]);
assert.deepEqual(
  buildIndex("alternance", [{ ...row("1", "Formaposte Sud-Est"), is_school_ad: false }, row("2", "ICADE"), row("3", "Euroformation")] as never, now).cities["lyon"].ids,
  ["2", "1", "3"],
);
assert.equal(cleanCompanyName("Stage"), "Entreprise non communiquée");
assert.equal(cleanCompanyName("Backstage"), "Backstage");
console.log("seo-entreprises : ok");
