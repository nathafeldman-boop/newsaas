import assert from "node:assert/strict";
import { guarantee48Window } from "../src/lib/premium/guaranteeTerms";

// Achat après le 4/12 15 h : demande de la 48e à la 60e heure.
const v2 = guarantee48Window("2026-12-05T10:00:00Z");
assert.equal(v2.deadline.toISOString(), "2026-12-07T10:00:00.000Z");
assert.equal(v2.opensAt.toISOString(), "2026-12-07T10:00:00.000Z");
assert.equal(v2.closesAt.toISOString(), "2026-12-07T22:00:00.000Z");
// Achat avant : 3 jours après le paiement (CGV d'origine).
const v1 = guarantee48Window("2026-12-01T10:00:00Z");
assert.equal(v1.closesAt.toISOString(), "2026-12-04T10:00:00.000Z");
console.log("guarantee48-window: ok");
