import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { promo50PricesFor } from "../src/lib/campaigns/promo50";
import { centsText, discountedCents } from "../src/lib/pricing/discount";
import { extractEmailAddress, fromWithName } from "../src/lib/resend/sender";

// Prix affichés sur le bouton = prix de Stripe (relevés du 21/12 : 4,99 / 7,50 / 10,39 €).
assert.equal(centsText(discountedCents(999, 50)), "4,99 €");
assert.equal(centsText(discountedCents(1500, 50)), "7,50 €");
assert.equal(centsText(discountedCents(2079, 50)), "10,39 €");
assert.equal(centsText(discountedCents(1000, 50)), "5 €");
assert.equal(centsText(discountedCents(1999, 20)), "15,99 €");
assert.equal(discountedCents(2079, 0), 2079);

// Email -50 % (21/12) : le prix écrit est celui du compte (groupe du test de prix), et le lien montre l'offre avant Stripe.
assert.deepEqual(promo50PricesFor("00000000-0000-4000-8000-000000000000"), { first: "4,99 €", then: "9,99 €" });
assert.deepEqual(promo50PricesFor("01000000-0000-4000-8000-000000000000"), { first: "7,50 €", then: "15 €" });
assert.ok(readFileSync("src/lib/pricing/welcome.ts", "utf8").includes("PROMO50_EVENT"), "prix de bienvenue pendant les 24 h du code");
assert.ok(!readFileSync("src/app/paiement/page.tsx", "utf8").includes("AutoSubmit"), "jamais de départ automatique vers Stripe");
const goRoute = readFileSync("src/app/(app)/premium/go/route.ts", "utf8");
assert.ok(goRoute.indexOf('params.get("auto") === "1"') < goRoute.indexOf("await startCheckout("), "connecté : l'offre avant Stripe");

// Expéditeur : quel que soit le format saisi dans RESEND_FROM_EMAIL, une seule paire de chevrons.
for (const raw of ["contact@stageio.fr", "Stageio <contact@stageio.fr>", '"Stageio" <contact@stageio.fr>', "contact@stageio.fr.", " contact@stageio.fr "]) {
  assert.equal(extractEmailAddress(raw), "contact@stageio.fr", raw);
  assert.equal(fromWithName("Stageio", raw), "Stageio <contact@stageio.fr>", raw);
}
assert.equal(fromWithName("Nathan de Stageio", "Stageio <contact@stageio.fr>"), "Nathan de Stageio <contact@stageio.fr>");
assert.equal(fromWithName("Stageio", undefined), "Stageio <onboarding@resend.dev>");
assert.equal(fromWithName("Stageio", ""), "Stageio <onboarding@resend.dev>");

console.log("paiement-prix-promo : OK");
