import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://base.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "cle-service";
process.env.RESEND_API_KEY = "re_test";
process.env.RESEND_FROM_EMAIL = "contact@stageio.fr";
process.env.PAYMENT_LINK_SECRET = "cle-de-test";

// Base et Resend simulés au niveau réseau : aucun vrai appel ne part.
type Row = { id: string; user_id: string; event_type: string; metadata: Record<string, unknown> };
let rows: Row[] = [];
let mails: { to: string; subject: string; key: string | null }[] = [];
let calls: string[] = [];
let dbDown = false;
let resendDown = false;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const method = init?.method ?? "GET";
  calls.push(`${method} ${url.host}${url.pathname}`);
  if (url.host === "api.resend.com") {
    if (resendDown) return json({ name: "application_error", message: "panne", statusCode: 500 }, 422);
    const body = JSON.parse(String(init?.body));
    mails.push({ to: body.to, subject: body.subject, key: new Headers(init?.headers).get("idempotency-key") });
    return json({ id: "mail-1" });
  }
  assert.equal(url.host, "base.test");
  if (dbDown) return json({ message: "panne" }, 400);
  if (url.pathname.endsWith("/profiles")) {
    assert.equal(url.searchParams.get("id"), `eq.${PROMO50_ONE_SHOT_TEST.userId}`, "seul le compte de test est lu");
    return json([{ id: PROMO50_ONE_SHOT_TEST.userId, email: "test@example.com", full_name: "Test", subscription_status: null }]);
  }
  if (method === "POST") {
    const row = { id: `e${rows.length + 1}`, ...JSON.parse(String(init?.body)) } as Row;
    rows.push(row);
    return json({ id: row.id }, 201);
  }
  if (method === "DELETE") {
    rows = rows.filter((r) => `eq.${r.id}` !== url.searchParams.get("id"));
    return new Response(null, { status: 204 });
  }
  const wanted = JSON.parse(url.searchParams.get("metadata")!.replace(/^cs\./, "")) as { test_key: string };
  return json(rows.filter((r) => `eq.${r.user_id}` === url.searchParams.get("user_id") && r.metadata.test_key === wanted.test_key).map((r) => ({ id: r.id })));
}) as typeof fetch;

import { PROMO50, PROMO50_ONE_SHOT_TEST, PROMO50_PAUSED, sendPromo50OneShotTest } from "../src/lib/campaigns/promo50";

async function main() {
  const now = Date.parse("2026-12-21T23:20:00Z");
  assert.equal(PROMO50_PAUSED, true, "les envois à tous restent en pause");

  // Un ancien évènement promo50 du compte (sans la clé) ne bloque pas le test.
  rows = [{ id: "ancien", user_id: PROMO50_ONE_SHOT_TEST.userId, event_type: PROMO50.event, metadata: { subject: "A" } }];

  // Base illisible : rien n'est réservé, rien ne part.
  dbDown = true;
  assert.equal(await sendPromo50OneShotTest(now), "base_illisible");
  assert.ok(!calls.some((c) => c.includes("resend") || c.startsWith("POST")));
  dbDown = false;

  // Resend refuse : la réservation est retirée, le passage suivant réessaie.
  const error = console.error;
  console.error = () => {};
  resendDown = true;
  assert.equal(await sendPromo50OneShotTest(now), "envoi_impossible");
  console.error = error;
  assert.equal(rows.length, 1);
  resendDown = false;

  // Un seul envoi, au bon compte, puis plus rien.
  assert.equal(await sendPromo50OneShotTest(now), "envoye");
  assert.equal(await sendPromo50OneShotTest(now + 600_000), "deja_envoye");
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, "test@example.com");
  assert.equal(mails[0].key, PROMO50_ONE_SHOT_TEST.key);
  assert.match(mails[0].subject, /^\[TEST\] /);
  assert.deepEqual(rows[1].metadata, { test: true, test_key: PROMO50_ONE_SHOT_TEST.key });

  // S'éteint tout seul : aucun appel après la date, même sans envoi.
  rows = [];
  mails = [];
  calls = [];
  assert.equal(await sendPromo50OneShotTest(Date.parse("2026-12-22T12:00:00Z")), "expire");
  assert.equal(calls.length, 0);
  console.log("promo50-test-unique : OK");
}
void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
