import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { checkoutVariant, embeddedCheckoutEnabled } from "../src/lib/ab/checkout";

// Groupe stable : le même compte tombe toujours dans le même groupe.
const id = "6f1c2d3e-0000-4000-8000-0000000000a2";
assert.equal(checkoutVariant(id), checkoutVariant(id));
assert.equal(checkoutVariant("6f1c2d3e-0000-4000-8000-0000000000a2"), "embedded");
assert.equal(checkoutVariant("6f1c2d3e-0000-4000-8000-0000000000a3"), "hosted");

// Environ moitié-moitié.
let embedded = 0;
for (let i = 0; i < 4000; i++) if (checkoutVariant(randomUUID()) === "embedded") embedded++;
assert.ok(embedded > 1700 && embedded < 2300, `répartition ${embedded}/4000`);

// Sans clé publique Stripe : personne n'a la fenêtre, tout le monde garde la page Stripe.
assert.equal(embeddedCheckoutEnabled(id, undefined), false);
assert.equal(embeddedCheckoutEnabled(id, "  "), false);
assert.equal(embeddedCheckoutEnabled(id, "pk_live_x"), false); // test arrêté le 13/12
assert.equal(embeddedCheckoutEnabled("6f1c2d3e-0000-4000-8000-0000000000a3", "pk_live_x"), false);
console.log("checkout-ab : OK");
