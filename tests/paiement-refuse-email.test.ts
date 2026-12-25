// Email « ton paiement n'est pas passé » (22/12) : qui le reçoit, et ce qu'il dit.
// Lancer : npx tsx --tsconfig tsconfig.json tests/paiement-refuse-email.test.ts
import assert from "node:assert/strict";
import { refusalsFrom, renderPaymentRefused, shouldNotifyRefusal, wasCutForRefusal, type RefusedProfile } from "../src/lib/campaigns/paiementRefuse";
import { PAYMENT_REFUSED_EVENT } from "../src/lib/campaigns/serieEvents";
import { REFUSED_CUT_COMMENT } from "../src/lib/stripe/refusedPayment";
import { planPricesFor, salePriceGroup } from "../src/lib/pricing/plans";

const NOW = Date.parse("2026-12-23T08:12:00Z");
const REFUSED = NOW - 86_400_000;

const inv = (over: Record<string, unknown> = {}) =>
  ({
    id: "in_1", created: REFUSED / 1000, billing_reason: "subscription_cycle", customer: "cus_1",
    parent: { subscription_details: { subscription: "sub_1" } },
    ...over,
  }) as never;
assert.deepEqual(refusalsFrom([inv()]), [{ customerId: "cus_1", invoiceId: "in_1", subscriptionId: "sub_1", at: REFUSED }]);
assert.equal(refusalsFrom([inv(), inv({ id: "in_0", created: REFUSED / 1000 - 900 })]).length, 1, "un par client");
assert.equal(refusalsFrom([inv({ billing_reason: "subscription_create" })]).length, 0, "premier paiement : pas concerné");
const cut = (status: string, comment: string | null) => wasCutForRefusal({ status, cancellation_details: { comment } } as never);
assert.equal(cut("canceled", REFUSED_CUT_COMMENT), true);
assert.equal(cut("canceled", null), false, "résilié par la personne : pas concerné");
assert.equal(cut("past_due", null), false, "encore récupérable");

const p: RefusedProfile = {
  id: "7a1f6a3e-0000-4000-8000-000000000001", email: "lea@example.com", full_name: "Léa Martin", stripe_customer_id: "cus_1",
  subscription_status: "canceled", current_period_end: new Date(NOW + 30 * 86_400_000).toISOString(), notify_new_offers: true, search_completed_at: null,
};
const ev = (event_type: string, at: number) => ({ event_type, created_at: new Date(at).toISOString() });
assert.equal(shouldNotifyRefusal(p, REFUSED, []), true);
assert.equal(shouldNotifyRefusal({ ...p, notify_new_offers: false }, REFUSED, []), false, "désabonné");
assert.equal(shouldNotifyRefusal({ ...p, subscription_status: "active" }, REFUSED, []), false, "a repris");
assert.equal(shouldNotifyRefusal({ ...p, search_completed_at: "2026-12-01" }, REFUSED, []), false, "a trouvé");
assert.equal(shouldNotifyRefusal(p, REFUSED, [ev(PAYMENT_REFUSED_EVENT, REFUSED + 1000)]), false, "une seule fois");
assert.equal(shouldNotifyRefusal(p, REFUSED, [ev("churn_winback_email", REFUSED + 1000)]), false, "déjà écrit depuis ce refus");
assert.equal(shouldNotifyRefusal(p, REFUSED, [ev(PAYMENT_REFUSED_EVENT, REFUSED - 40 * 86_400_000)]), true, "nouveau refus");

const e = renderPaymentRefused(p, NOW);
const prices = planPricesFor(salePriceGroup(p.id));
assert.ok(e.subject.startsWith("Léa, "));
assert.ok(e.text.includes(prices.monthly.welcome) && e.text.includes(prices.lifetime.welcome), "prix du groupe du compte");
assert.ok(e.text.includes("vendredi 25 décembre"), "48 h après l'envoi");
assert.ok(e.html.includes("plan=monthly") && e.html.includes("plan=lifetime") && e.html.includes("/api/unsubscribe?u="));
assert.ok(renderPaymentRefused({ id: p.id, full_name: '<b>"x"' }, NOW).html.includes("&lt;b&gt;"));
console.log("paiement-refuse-email : OK");
