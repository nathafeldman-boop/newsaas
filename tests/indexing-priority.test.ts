import assert from "node:assert/strict";
import { sortByContractPriority } from "../src/lib/seo/indexingPriority";

const rows = [
  { id: "a", contract_type: "cdi" },
  { id: "b", contract_type: "alternance" },
  { id: "c", contract_type: "cdd" },
  { id: "d", contract_type: "stage" },
  { id: "e", contract_type: "alternance" },
];
assert.deepEqual(sortByContractPriority(rows).map((r) => r.id), ["b", "d", "e", "a", "c"]);
assert.deepEqual(sortByContractPriority([]), []);
console.log("indexing-priority ok");
