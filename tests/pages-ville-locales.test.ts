// Pages « stage de 3e à Paris » : rien hors du rayon annoncé (30/12).
// Lancer : npx tsx --tsconfig tsconfig.json tests/pages-ville-locales.test.ts [dossier de réponses 1élève1stage]
import assert from "node:assert/strict";
import { fetchE1S, isLocalE1S, type E1SOffer } from "../src/lib/schoolStage/schoolOffers";
import { SCHOOL_SECTORS, toCompanies } from "../src/lib/schoolStage/companies";

const paris = { lat: 48.8566, lon: 2.3522 };
const toulouse = { lat: 43.6047, lon: 1.4442 };
const lille = { lat: 50.6292, lon: 3.0573 };
const at = (city: string | undefined, lat?: number | null, lon?: number | null): E1SOffer => ({ id: 1, title: "Stage", city, lat, lon });

assert.equal(isLocalE1S(at("Paris", 48.87, 2.33), paris), true);
assert.equal(isLocalE1S(at("Saint-Denis", 48.936, 2.357), paris), true);
assert.equal(isLocalE1S(at("Grenoble", 45.1885, 5.7245), paris), false, "Grenoble sur la page Paris");
assert.equal(isLocalE1S(at("38926", 48.8566, 2.3522), paris), false, "Grenoble placée à Paris par la plateforme");
assert.equal(isLocalE1S(at("Lille", lille.lat, lille.lon), toulouse), false);
assert.equal(isLocalE1S(at("Roubaix", 50.6942, 3.1746), lille), true);
assert.equal(isLocalE1S(at("Paris"), paris), false, "coordonnées absentes");
assert.equal(isLocalE1S(at("Paris", null, null), paris), false);
assert.equal(isLocalE1S(at("Paris", 0, 0), paris), false, "coordonnées invalides");
assert.equal(isLocalE1S(at(undefined, 48.87, 2.33), paris), false, "ville absente");
// Limite du rayon : 1 degré de latitude = 111,2 km.
assert.equal(isLocalE1S(at("Limite", paris.lat + 24.9 / 111.2, paris.lon), paris), true);
assert.equal(isLocalE1S(at("Limite", paris.lat + 26 / 111.2, paris.lon), paris), false);

// La lecture de la plateforme filtre avant tout affichage ou enregistrement.
async function main() {
  const real = globalThis.fetch;
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ internshipOffers: [at("38926", 48.8566, 2.3522), { ...at("Paris", 48.87, 2.33), id: 2 }], pageLinks: null }))) as typeof fetch;
  const list = await fetchE1S({ ...paris, departement: "75", label: "Paris" }, 2);
  globalThis.fetch = real;
  assert.deepEqual(list.map((o) => o.id), [2]);

  const naf = SCHOOL_SECTORS.find((s) => s.id === "commerce")!.naf;
  const shop = (siret: string, brand: string) => ({ siret, adresse: "1 RUE A 75009 PARIS", activite_principale: Object.keys(naf)[0], etat_administratif: "A", liste_enseignes: [brand] });
  const shops = toCompanies([{ nom_complet: "X", matching_etablissements: [shop("1", "CAMAIEU"), shop("2", "Camaïeu"), shop("3", "ARMAND THIERY")] }] as never, naf);
  assert.deepEqual(shops.map((c) => c.siret), ["3"]);
  console.log("pages ville : ok");
}
void main();

// Le département est celui de l'offre, jamais celui de l'élève (30/12).
import { departementOfAddress, e1sToRow } from "../src/lib/schoolStage/schoolOffers";
const nanterre = { lat: 48.892, lon: 2.206, departement: "92", label: "Nanterre" };
const parisOffer = { ...at("PARIS", 48.87, 2.33), fits_for_troisieme_or_quatrieme: true };
assert.equal(e1sToRow(parisOffer, nanterre, "75")!.location, "75 - Paris");
assert.equal(e1sToRow(parisOffer, nanterre)!.location, "Paris", "inconnu : pas de faux département");
assert.equal(departementOfAddress("30 Avenue D'Italie 75013 Paris"), "75");
assert.equal(departementOfAddress("12345 Route X 20000 Ajaccio"), "2A");
assert.equal(departementOfAddress("Rue X 20200 Bastia"), "2B");
assert.equal(departementOfAddress("Rue X 97400 Saint-Denis"), "974");
assert.equal(departementOfAddress("sans code"), null);
