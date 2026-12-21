import assert from "node:assert/strict";
import { centsText, discountedCents } from "../src/lib/pricing/discount";
import { extractEmailAddress, fromWithName } from "../src/lib/resend/sender";

// Prix affichés sur le bouton = prix de Stripe (relevés du 21/12 : 4,99 / 7,50 / 10,39 €).
assert.equal(centsText(discountedCents(999, 50)), "4,99 €");
assert.equal(centsText(discountedCents(1500, 50)), "7,50 €");
assert.equal(centsText(discountedCents(2079, 50)), "10,39 €");
assert.equal(centsText(discountedCents(1000, 50)), "5 €");
assert.equal(centsText(discountedCents(1999, 20)), "15,99 €");
assert.equal(discountedCents(2079, 0), 2079);

// Expéditeur : quel que soit le format saisi dans RESEND_FROM_EMAIL, une seule paire de chevrons.
for (const raw of ["contact@stageio.fr", "Stageio <contact@stageio.fr>", '"Stageio" <contact@stageio.fr>', "contact@stageio.fr.", " contact@stageio.fr "]) {
  assert.equal(extractEmailAddress(raw), "contact@stageio.fr", raw);
  assert.equal(fromWithName("Stageio", raw), "Stageio <contact@stageio.fr>", raw);
}
assert.equal(fromWithName("Nathan de Stageio", "Stageio <contact@stageio.fr>"), "Nathan de Stageio <contact@stageio.fr>");
assert.equal(fromWithName("Stageio", undefined), "Stageio <onboarding@resend.dev>");
assert.equal(fromWithName("Stageio", ""), "Stageio <onboarding@resend.dev>");

console.log("paiement-prix-promo : OK");
