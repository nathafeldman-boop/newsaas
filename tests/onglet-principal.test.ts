// Emails automatiques : une adresse par type, et rien qui ressemble à une pub
// (26/12, Nathan : « faut pas que nos emails soient dans l'onglet Promotions »).
// Lancer : npx tsx --tsconfig tsconfig.json tests/onglet-principal.test.ts
import assert from "node:assert/strict";
import { needsReplyTo, senderFor } from "../src/lib/resend/sender";
import { withReplyTo } from "../src/lib/resend/client";
import { CONTACT_EMAIL } from "../src/lib/site";
import { renderPromo20Email } from "../src/lib/campaigns/promo20";
import { renderCheckoutRelance } from "../src/lib/campaigns/relanceCheckout";
import { renderFreshAlert } from "../src/lib/subscribers/freshAlerts";
import { renderOfferAlert } from "../src/lib/alerts/offerAlert";
import type { CampaignProfile } from "../src/lib/campaigns/relanceOffres";

for (const raw of ["contact@stageio.fr", "Stageio <contact@stageio.fr>"]) {
  assert.equal(senderFor("offres", raw), "Stageio <offres@stageio.fr>");
  assert.equal(senderFor("vente", raw), "Nathan de Stageio <nathan@stageio.fr>");
  assert.equal(senderFor("compte", raw), "Stageio <contact@stageio.fr>");
}
assert.equal(senderFor("vente", ""), null, "sans adresse, rien ne part");

// Ces adresses n'ont pas de boîte : la réponse va à contact@, sans écraser un choix explicite.
assert.equal(needsReplyTo("Stageio <contact@stageio.fr>"), false);
assert.equal(withReplyTo({ from: "Stageio <offres@stageio.fr>" } as Record<string, unknown>).replyTo, CONTACT_EMAIL);
assert.equal(withReplyTo({ from: "Nathan de Stageio <nathan@stageio.fr>", replyTo: "a@b.fr" }).replyTo, "a@b.fr");
assert.equal("replyTo" in withReplyTo({ from: "Stageio <contact@stageio.fr>" }), false);

const p = { id: "00000000-0000-4000-8000-000000000001", email: "a@b.fr", full_name: "Inès Martin", city: null, sectors: [], looking_for: ["alternance"] } as unknown as CampaignProfile;
const match = { offer: { id: "o1", title: "Vendeuse", company: "Boutique", location: "Lyon", contract_type: "alternance" as const }, score: 82 };
const emails = {
  promo: renderPromo20Email(p, Date.parse("2026-12-26T16:00:00Z")),
  paiement: renderCheckoutRelance({ id: p.id, email: "a@b.fr", full_name: "Inès Martin" }),
  fraiche: renderFreshAlert({ id: p.id, full_name: "Inès Martin" }, [match]),
  alerte: renderOfferAlert({ profileId: p.id, firstName: "Inès", matches: [match], frequency: "daily" }),
};
for (const [name, e] of Object.entries(emails)) {
  assert.ok(!/<img/i.test(e.html), `${name} : pas d'image`);
  assert.ok(!/background:#0/i.test(e.html), `${name} : ni bandeau ni gros bouton`);
  assert.ok(!/%|€|!|promo|gratuit/i.test(e.subject), `${name} : objet sans promo (${e.subject})`);
  assert.ok(!/\b[A-ZÉÈÀ]{6,}\b/.test(e.text.replace(/https?:\S+/g, "")), `${name} : pas de majuscules criées`);
  assert.ok((e.html.match(/<a /g) ?? []).length <= 5, `${name} : peu de liens`);
  assert.ok(e.html.includes("/api/unsubscribe?u="), `${name} : le désabonnement reste visible`);
}
assert.ok(emails.fraiche.html.includes("Principale") && !emails.promo.html.includes("Principale"));
console.log("onglet-principal ok");
