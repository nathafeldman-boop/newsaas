import assert from "node:assert/strict";
import { PROMO20, parisHour, planPromo20Salve, promo20StillValid, renderPromo20Email } from "../src/lib/campaigns/promo20";
import { exitOfferVariant } from "../src/lib/ab/exitOffer";
import type { CampaignProfile } from "../src/lib/campaigns/relanceOffres";

// Salves : pas avant le début, 9 h à 20 h (Paris), 500 au plus par passage.
assert.equal(planPromo20Salve(Date.parse("2026-12-12T14:00:00Z"), 0).kind, "skipped"); // avant 16 h
assert.equal(planPromo20Salve(Date.parse("2026-12-12T15:10:00Z"), 0).kind, "run"); // 16 h 10
assert.equal(parisHour(Date.parse("2026-12-12T15:10:00Z")), 16);
assert.deepEqual(planPromo20Salve(Date.parse("2026-12-12T15:10:00Z"), 120), { kind: "run", size: 380 });
assert.deepEqual(planPromo20Salve(Date.parse("2026-12-12T15:10:00Z"), 500), { kind: "skipped", reason: "deja_parti" });
assert.deepEqual(planPromo20Salve(Date.parse("2026-12-12T19:10:00Z"), 0), { kind: "skipped", reason: "hors_horaires" }); // 20 h 10
assert.deepEqual(planPromo20Salve(Date.parse("2026-12-13T06:10:00Z"), 0), { kind: "skipped", reason: "hors_horaires" }); // 7 h 10
assert.equal(planPromo20Salve(Date.parse("2026-12-13T08:10:00Z"), 0).kind, "run"); // 9 h 10 dimanche

assert.deepEqual(planPromo20Salve(Date.parse("2026-12-14T19:00:00Z"), 0), { kind: "skipped", reason: "terminee" });

// 48 h : vrai jusqu'à l'échéance, plus après.
const sent = Date.parse("2026-12-12T16:00:00Z");
assert.equal(promo20StillValid(sent, sent + 47 * 3_600_000 + 59 * 60_000), true);
assert.equal(promo20StillValid(sent, sent + 48 * 3_600_000), false);
assert.equal(promo20StillValid(sent, sent - 1000), false);

// Email : code en grand, bouton, hebdo seulement pour le groupe de l'offre, jamais d'emoji.
const base: CampaignProfile = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "a@b.fr",
  full_name: "Inès Martin",
  city: null,
  sectors: [],
  looking_for: ["alternance"],
  subscription_status: null,
  total_paid_cents: 0,
  notify_new_offers: true,
  search_completed_at: null,
  inactive_campaign_emails_sent: 0,
  created_at: "2026-11-01T00:00:00Z",
  last_active_at: null,
} as unknown as CampaignProfile;
const find = (variant: "offre" | "rien") => {
  for (let i = 0; i < 200; i++) {
    const id = `${i.toString(16).padStart(8, "0")}-0000-4000-8000-000000000001`;
    if (exitOfferVariant(id) === variant) return { ...base, id };
  }
  throw new Error("pas de compte trouvé");
};
const now = Date.parse("2026-12-12T16:00:00Z");
const withWeekly = renderPromo20Email(find("offre"), now);
const without = renderPromo20Email(find("rien"), now);
assert.match(withWeekly.subject, /-20 %/);
for (const e of [withWeekly, without]) {
  assert.ok(e.html.includes("STAGE20") && e.text.includes("STAGE20"));
  assert.ok(e.html.includes("PROFITER DE MES -20 %"));
  assert.ok(e.html.includes("/api/unsubscribe?u="), "lien de désabonnement");
  assert.ok(!/\p{Extended_Pictographic}/u.test(e.subject + e.html + e.text), "aucun emoji");
  assert.ok(e.html.includes("lundi 14 décembre") || e.html.includes("mardi 14 décembre") || e.html.includes("14 décembre"), "échéance à 48 h : 14/12");
}
assert.ok(withWeekly.html.includes("6,99") && withWeekly.html.includes("plan=weekly_exit"));
assert.ok(withWeekly.html.includes("plan=monthly") && without.html.includes("plan=monthly"), "bouton principal : paiement direct, mensuel");
assert.ok(withWeekly.html.includes("auto=1"), "ouverture directe de Stripe");
assert.ok(!without.html.includes("6,99") && !without.html.includes("weekly_exit"), "pas d'hebdo pour l'autre moitié");
// L'hebdo est tout en bas, après le code et le bouton.
assert.ok(withWeekly.html.indexOf("6,99") > withWeekly.html.indexOf("PROFITER DE MES"));
assert.equal(PROMO20.salve, 500);
console.log("promo20 ok");
