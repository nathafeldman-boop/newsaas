// Titres et descriptions Google des pages entreprise (30/12).
import assert from "node:assert/strict";
import { companyDescription, companyTitle, DESCRIPTION_MAX, TITLE_MAX } from "../src/lib/seo/companyMeta";

assert.equal(companyTitle("AIRBUS", "stage", 12), "AIRBUS : recrutement en stage (12 offres)");
assert.equal(companyTitle("AIRBUS", "stage", 1), "AIRBUS : recrutement en stage (1 offre)");
assert.equal(companyTitle("YouSchool", "alternance", 173), "YouSchool : offres en alternance (173 offres)".length <= TITLE_MAX ? "YouSchool : offres en alternance (173 offres)" : "");
assert.doesNotMatch(companyDescription("YouSchool", "alternance", 173, ["Pau"]), /recrute/);
assert.match(companyDescription("AIRBUS", "stage", 12, ["Toulouse"]), /^AIRBUS recrute : 12 offres en stage à Toulouse\./);

const names = ["Accor", "GEIQ BTP PAYS DE SAVOIE ET DE L AIN", "ASS GROUPEMENT D EMPLOYEURS SOINS ET AID", "Institut des Métiers Network - Bordeaux", "GEIQ MOBILITE NOUVELLE AQUITAINE", "X".repeat(120), "Très ".repeat(30)];
for (const name of names)
  for (const kind of ["alternance", "stage", "alternance et stage"])
    for (const count of [1, 24, 1200]) {
      const title = companyTitle(name, kind, count);
      const description = companyDescription(name, kind, count, ["Villeneuve-d'Ascq", "Bessines-sur-Gartempe", "La Magdelaine-sur-Tarn"]);
      assert.ok(title.length > 10 && title.length <= TITLE_MAX, `${title.length} ${title}`);
      assert.ok(description.length > 50 && description.length <= DESCRIPTION_MAX, `${description.length} ${description}`);
    }
for (const n of names.slice(0, 5)) console.log(companyTitle(n, "alternance", 16), "|", companyDescription(n, "alternance", 16, ["Lyon", "Paris", "Nantes"]));
