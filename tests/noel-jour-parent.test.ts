// Jour de Noël (prix de bienvenue jusqu'à minuit) et lien de paiement envoyé à un parent (25/12).
// Lancer : npx tsx --tsconfig tsconfig.json tests/noel-jour-parent.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { christmasDayEndsAt, CHRISTMAS_OFFER_ENDS } from "../src/lib/pricing/plans";

const at = (iso: string) => Date.parse(iso);
assert.equal(christmasDayEndsAt(at("2026-12-24T23:59:59+01:00")), null, "la veille : rien");
assert.equal(christmasDayEndsAt(at("2026-12-25T00:00:00+01:00")), CHRISTMAS_OFFER_ENDS);
assert.equal(christmasDayEndsAt(at("2026-12-25T23:59:59+01:00")), at("2026-12-26T00:00:00+01:00"));
assert.equal(christmasDayEndsAt(at("2026-12-26T00:00:00+01:00")), null, "à minuit, c'est fini");

// L'affichage et l'encaissement lisent la même fin (getWelcomeEndsAt).
const welcome = readFileSync("src/lib/pricing/welcome.ts", "utf8");
assert.match(welcome, /christmasDayEndsAt\(\) \?\? 0/);
assert.match(welcome, /getSentOfferEndsAt\(userId, PARENT_LINK_EVENT, PARENT_LINK_HOURS\)/);
// Le lien au parent n'est noté qu'une fois : le prix ne se relance pas.
assert.match(readFileSync("src/app/(app)/premium/actions.ts", "utf8"), /\(count \?\? 0\) > 0\) return;/);
// La renonciation à la rétractation reste écrite sous le bouton.
assert.match(readFileSync("src/components/premium/PricingSelector.tsx", "utf8"), /tu renonces expressément à ton droit de rétractation de 14 jours/);
console.log("noel-jour-parent : OK");
