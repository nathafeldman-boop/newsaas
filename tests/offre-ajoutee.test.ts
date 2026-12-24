import assert from "node:assert/strict";
import { isPublicIp, safeUrl } from "../src/lib/offers/safeFetch";
import { canReadOffer, guessContract, isUserOffer, parseJobPage, userOfferExternalId } from "../src/lib/offers/userOffer";

for (const ip of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.1.1", "172.20.0.1", "100.64.0.1", "0.0.0.0", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "2002:7f00:1::"]) assert.equal(isPublicIp(ip), false, ip);
for (const ip of ["93.184.216.34", "2606:4700::1111"]) assert.equal(isPublicIp(ip), true, ip);
for (const u of ["https://localhost", "https://127.0.0.1/x", "https://2130706433/", "https://[::1]/", "https://a.internal/", "https://site.fr:8080/", "https://u:p@site.fr/", "ftp://site.fr", "javascript:alert(1)", "bonjour"]) assert.equal(safeUrl(u), null, u);
assert.equal(safeUrl("fr.indeed.com/viewjob?jk=1")?.href, "https://fr.indeed.com/viewjob?jk=1");

const a = { source: "manuel" as const, external_id: userOfferExternalId("u1", "https://x.fr/1") };
assert.equal(isUserOffer(a), true);
assert.equal(canReadOffer(a, "u1"), true);
assert.equal(canReadOffer(a, "u2"), false, "privée pour les autres comptes");
assert.equal(canReadOffer(a, null), false);
assert.equal(canReadOffer({ source: "france_travail", external_id: "user:u1:x" }, "u2"), true);

const ld = { "@graph": [{ "@type": "WebPage" }, { "@type": "JobPosting", title: "Assistant marketing H/F", hiringOrganization: { name: "Maison Durand" }, jobLocation: [{ address: { addressLocality: "Lyon" } }], employmentType: "INTERN", description: "&lt;p&gt;Contrat d&amp;#39;apprentissage&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Réseaux sociaux&lt;/li&gt;&lt;/ul&gt;" }] };
const d = parseJobPage(`<html><script type="application/ld+json">{oups</script><script type="application/ld+json">${JSON.stringify(ld)}</script>`);
assert.deepEqual([d.title, d.company, d.location, d.contractType], ["Assistant marketing H/F", "Maison Durand", "Lyon", "stage"]);
assert.match(d.description, /Contrat d'apprentissage\nRéseaux sociaux/);
assert.ok(!/[<>]/.test(d.description));
const og = parseJobPage(`<meta property="og:title" content="Alternance chargé d'affaires | Site">`);
assert.deepEqual([og.title, og.company, og.contractType], ["Alternance chargé d'affaires", "", "alternance"]);
assert.equal(guessContract("Vendeur CDI"), "cdi");
console.log("offre-ajoutee : OK");
