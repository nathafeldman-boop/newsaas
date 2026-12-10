import assert from "node:assert/strict";
import { clientIp, ipFingerprint, isBotUserAgent, parisDay, referrerHost } from "../src/lib/analytics/lpVisit";

// Journée à l'heure de Paris : 23 h 30 UTC le 9/12 = 0 h 30 le 10/12 à Paris.
assert.equal(parisDay(Date.parse("2026-12-09T23:30:00Z")), "2026-12-10");
assert.equal(parisDay(Date.parse("2026-12-09T22:30:00Z")), "2026-12-09");

// Première IP de la chaîne transmise par Vercel.
assert.equal(clientIp(new Headers({ "x-forwarded-for": "81.2.3.4, 10.0.0.1" })), "81.2.3.4");
assert.equal(clientIp(new Headers({ "x-vercel-forwarded-for": "81.2.3.4" })), "81.2.3.4");
assert.equal(clientIp(new Headers()), null);

// Même IP, même jour : même empreinte (une seule visite) ; jour suivant : autre empreinte ; jamais l'IP en clair.
const a = ipFingerprint("81.2.3.4", "2026-12-09", "sel");
assert.equal(a, ipFingerprint("81.2.3.4", "2026-12-09", "sel"));
assert.notEqual(a, ipFingerprint("81.2.3.4", "2026-12-10", "sel"));
assert.ok(!a.includes("81.2.3.4"));

assert.ok(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)"));
assert.ok(isBotUserAgent(null));
assert.ok(!isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"));

assert.equal(referrerHost("https://www.google.com/search?q=x"), "google.com");
assert.equal(referrerHost("https://www.stageio.fr/offres"), null);
assert.equal(referrerHost("pas une url"), null);
console.log("lp-visits : OK");
import { deviceFromUserAgent } from "../src/lib/analytics/lpVisit";
assert.equal(deviceFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1"), "mobile");
assert.equal(deviceFromUserAgent("Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36"), "mobile");
assert.equal(deviceFromUserAgent("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Safari/604.1"), "tablet");
assert.equal(deviceFromUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36"), "desktop");
assert.equal(deviceFromUserAgent(null), "desktop");
console.log("appareils : OK");
