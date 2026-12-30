// Page « stage janvier 2027 » : début lu dans l'annonce (30/12).
import assert from "node:assert/strict";
import { startsEarly2027 } from "../src/lib/offers/offerPeriods";
import { cleanJobTitle } from "../src/lib/seo/cleanJobTitle";

for (const yes of ["Stage de 6 mois à partir de janvier 2027.", "Démarrage : février 2027", "Dès janvier, tu rejoins l'équipe", "Date de début souhaitée : 4 janvier 2027", "Stage débutant en février 2027"])
  assert.equal(startsEarly2027(yes), true, yes);
for (const no of ["À partir de janvier 2026", "dès janvier 2028", "Début du stage en mars. Clôture des candidatures en janvier 2027", "Entreprise créée en janvier 2027", "À partir de septembre", "", null])
  assert.equal(startsEarly2027(no), false, String(no));
assert.equal(cleanJobTitle("2026.34 Offre de stage 3ème / Service mém...").startsWith("2026"), false);
console.log("stage janvier : ok");
