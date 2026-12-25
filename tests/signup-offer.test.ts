// Fiche d'offre → inscription : l'offre cliquée reste affichée (25/12).
import assert from "node:assert/strict";
import { signupHref } from "../src/lib/signup/intent";
import { signupOffer, signupOfferCard } from "../src/lib/signup/signupOffer";

const ID = "98426b78-bd9a-4ca0-a20e-03bc16359093";
assert.equal(signupHref({ type: "cdi", offerId: ID }), `/inscription?type=cdi&offre=${ID}`);
assert.equal(signupHref({ type: "stage" }), "/inscription?type=stage", "les autres pages ne changent pas");
assert.deepEqual(signupOfferCard({ title: "Agent d'accueil", company: "Mairie", location: "69 - LYON 03" }), { title: "Agent d'accueil", place: "Mairie · Lyon" });
assert.equal(signupOfferCard({ title: "Vendeur", company: "Entreprise non communiquée", location: null }).place, "");
void (async () => {
  assert.equal(await signupOffer("<script>"), null, "un texte arbitraire n'est jamais affiché");
  assert.equal(await signupOffer(undefined), null);
  console.log("signup-offer : OK");
})();
