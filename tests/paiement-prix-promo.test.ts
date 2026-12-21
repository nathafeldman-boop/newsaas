import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PROMO50, PROMO50_PAUSED, planPromo50Salve, promo50OffersFor, renderPromo50Email, renderPromo50Reminder } from "../src/lib/campaigns/promo50";
import type { CampaignProfile } from "../src/lib/campaigns/relanceOffres";
import { goPlanOffer, isGoCheckoutPlan } from "../src/lib/premium/goOffer";
import { centsText, discountedCents } from "../src/lib/pricing/discount";
import { extractEmailAddress, fromWithName } from "../src/lib/resend/sender";

// Prix affichés sur le bouton = prix de Stripe (relevés du 21/12 : 4,99 / 7,50 / 10,39 €).
assert.equal(centsText(discountedCents(999, 50)), "4,99 €");
assert.equal(centsText(discountedCents(1500, 50)), "7,50 €");
assert.equal(centsText(discountedCents(2079, 50)), "10,39 €");
assert.equal(centsText(discountedCents(1000, 50)), "5 €");
assert.equal(centsText(discountedCents(1999, 20)), "15,99 €");
assert.equal(discountedCents(2079, 0), 2079);

// Email -50 % (21/12) : les 3 formules, aux prix du compte (groupe du test de prix), chacune avec son lien direct vers le paiement.
const GROUP_A = "00000000-0000-4000-8000-000000000000";
const GROUP_B = "01000000-0000-4000-8000-000000000000";
const offersOf = (id: string) => promo50OffersFor(id).map((o) => [o.plan, o.first, o.then]);
assert.deepEqual(offersOf(GROUP_A), [["monthly", "4,99 €", "9,99 €"], ["quarterly", "10 €", "20 €"], ["lifetime", "20 €", "40 €"]]);
assert.deepEqual(offersOf(GROUP_B), [["monthly", "7,50 €", "15 €"], ["quarterly", "14 €", "28 €"], ["lifetime", "35 €", "70 €"]]);
assert.ok(readFileSync("src/lib/pricing/welcome.ts", "utf8").includes("PROMO50_EVENT"), "prix de bienvenue pendant les 24 h du code");
process.env.PAYMENT_LINK_SECRET ??= "cle-de-test";
const now = Date.parse("2026-12-22T09:00:00Z");
const profile = { id: GROUP_A, full_name: "Léa <b>" } as CampaignProfile;
for (const email of [renderPromo50Email(profile, now), renderPromo50Reminder(profile, now + 3_600_000)]) {
  for (const [plan, first] of offersOf(GROUP_A)) {
    assert.match(email.html, new RegExp(`premium/go\\?plan=${plan}&amp;[^"]*auto=1&amp;u=[^"]*&amp;s=[^"]*"[^>]*>Payer ${first}<`), `bouton signé ${plan}`);
    assert.ok(email.text.includes(`plan=${plan}&`), `lien texte ${plan}`);
  }
  assert.ok(!email.html.includes("Léa <b>"), "prénom échappé");
}
// Connecté, onboarding pas fini : le bouton de l'email mène au paiement, pas à l'onboarding.
const middleware = readFileSync("src/lib/supabase/middleware.ts", "utf8");
assert.match(middleware, /ONBOARDING_EXEMPT_PATHS = \[[^\]]*"\/paiement"[^\]]*\]/);
assert.match(middleware, /if \(!signedPaymentLink && !matchesPath\(pathname, ONBOARDING_EXEMPT_PATHS\)\)/);
// Le trimestriel est une formule des liens d'email, au même prix que l'email.
assert.ok(isGoCheckoutPlan("quarterly"));
const quarterly = goPlanOffer("quarterly", { active: true, endsAt: now + 1000, flashEndsAt: null, legacy: false, group: "a" }, now);
assert.deepEqual([quarterly.price, quarterly.unit, quarterly.regular], ["20 €", "3 mois", "35,20 €"]);
// Pause : rien ne part, même en pleine plage d'envoi.
assert.deepEqual(planPromo50Salve(now, 0, true), { kind: "skipped", reason: "en_pause" });
assert.deepEqual(planPromo50Salve(now, 0, false), { kind: "run", size: 1000 });
// Envois actifs jusqu'au mercredi 23/12 à 20 h (Paris) ; le dernier servi garde ses 24 h avant la fin du coupon Stripe (24/12 à 20 h).
assert.equal(PROMO50_PAUSED, false);
assert.deepEqual(planPromo50Salve(Date.parse("2026-12-23T18:50:00Z"), 0), { kind: "run", size: 1000 });
assert.deepEqual(planPromo50Salve(Date.parse("2026-12-23T19:00:00Z"), 0), { kind: "skipped", reason: "terminee" });
assert.ok(PROMO50.end + PROMO50.hours * 3_600_000 <= Date.parse("2026-12-24T19:00:00Z"), "24 h promises avant la fin du coupon");

// Expéditeur : quel que soit le format saisi dans RESEND_FROM_EMAIL, une seule paire de chevrons.
for (const raw of ["contact@stageio.fr", "Stageio <contact@stageio.fr>", '"Stageio" <contact@stageio.fr>', "contact@stageio.fr.", " contact@stageio.fr "]) {
  assert.equal(extractEmailAddress(raw), "contact@stageio.fr", raw);
  assert.equal(fromWithName("Stageio", raw), "Stageio <contact@stageio.fr>", raw);
}
assert.equal(fromWithName("Nathan de Stageio", "Stageio <contact@stageio.fr>"), "Nathan de Stageio <contact@stageio.fr>");
assert.equal(fromWithName("Stageio", undefined), "Stageio <onboarding@resend.dev>");
assert.equal(fromWithName("Stageio", ""), "Stageio <onboarding@resend.dev>");

console.log("paiement-prix-promo : OK");
