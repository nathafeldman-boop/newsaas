import assert from "node:assert/strict";
import { sortByContractPriority } from "../src/lib/seo/indexingPriority";

const row = (id: string, contract_type: string, company = id, title = "Vendeur") => ({ id, contract_type, company, title });
const rows = [
  row("a", "cdi"),
  row("b", "alternance", "Boulangerie Martin", "Vendeur en alternance"),
  row("c", "cdd"),
  row("s", "stage_scolaire"),
  // Même entreprise et même intitulé que « b » : après les offres différentes.
  row("b2", "alternance", " BOULANGERIE MARTIN", "Vendeur en alternance"),
  row("d", "stage"),
  row("e", "alternance"),
];
assert.deepEqual(sortByContractPriority(rows).map((r) => r.id), ["b", "d", "e", "b2", "s", "a", "c"]);
assert.deepEqual(sortByContractPriority([]), []);
console.log("indexing-priority ok");
