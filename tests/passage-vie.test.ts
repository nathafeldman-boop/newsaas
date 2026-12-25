// Passage de l'abonnement à l'accès à vie (25/12).
// Lancer : npx tsx --tsconfig tsconfig.json tests/passage-vie.test.ts
import assert from "node:assert/strict";
import { stopReplacedSubscription, switchableSubscription, LIFETIME_SWITCH_KIND } from "../src/lib/stripe/lifetimeSwitch";
import { passageKind, renderPassage, type PassageProfile } from "../src/lib/campaigns/passageVie";

const now = Date.parse("2026-12-25T10:00:00Z");
const base = {
  id: "00000000-0000-4000-8000-000000000001", email: "a@b.fr", full_name: "Léa Test", notify_new_offers: true, birth_date: null, search_completed_at: null,
  subscription_status: "active", stripe_subscription_id: "sub_1", current_period_end: "2027-01-10T00:00:00Z", premium_tier: null, subscription_price_cents: 799, subscription_interval: "month", total_paid_cents: 1598,
} as unknown as PassageProfile;
const p = (o: object) => ({ ...base, ...o }) as PassageProfile;

assert.equal(passageKind(base, now), "abonne");
assert.equal(passageKind(p({ subscription_status: "canceled" }), now), "ancien");
assert.equal(passageKind(p({ notify_new_offers: false }), now), null, "désabonné");
assert.equal(passageKind(p({ birth_date: "2010-01-01" }), now), null, "mineur");
assert.equal(passageKind(p({ premium_tier: "auto" }), now), null, "Auto");
assert.equal(passageKind(p({ current_period_end: "2027-03-01T00:00:00Z" }), now), null, "trimestriel");
assert.equal(passageKind(p({ subscription_status: "lifetime" }), now), null);
assert.equal(passageKind(p({ subscription_status: "past_due" }), now), null);
assert.equal(switchableSubscription(p({ subscription_price_cents: 1799 })), null, "Auto reconnu au prix");

const mail = renderPassage(base, "abonne", now);
assert.match(mail.text, /7,99 € par mois/);
assert.match(mail.text, /encore 5 mois ou plus/);
assert.match(mail.text, /plan=lifetime/);
assert.match(renderPassage(p({ subscription_price_cents: 350, subscription_interval: "week" }), "abonne", now).text, /encore 10 semaines/);

(async () => {
  const calls: string[] = [];
  const api = (status: string, customer = "cus_1", fail = false) =>
    ({ retrieve: async () => ({ status, customer }), cancel: async (id: string) => { if (fail) throw new Error("panne"); calls.push(id); } }) as never;
  const session = (o: object = {}) => ({ id: "cs_1", customer: "cus_1", payment_status: "paid", metadata: { kind: LIFETIME_SWITCH_KIND, replace_subscription: "sub_1" }, ...o }) as never;
  assert.deepEqual(await stopReplacedSubscription(session(), api("active")), { ok: true });
  assert.deepEqual(calls, ["sub_1"]);
  await stopReplacedSubscription(session(), api("canceled")); // rejoué
  await stopReplacedSubscription(session({ payment_status: "unpaid" }), api("active"));
  await stopReplacedSubscription(session({ metadata: {} }), api("active"));
  await stopReplacedSubscription(session(), api("active", "cus_autre"));
  assert.equal(calls.length, 1, "arrêté une seule fois, jamais hors du passage à vie");
  assert.deepEqual(await stopReplacedSubscription(session(), api("active", "cus_1", true)), { ok: false }, "échec : le webhook réessaie");
  console.log("passage-vie : OK");
})();
