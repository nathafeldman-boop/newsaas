// robots.txt : les robots sans intérêt n'ont plus les fiches d'offres, Google, Bing et ChatGPT gardent tout.
import assert from "node:assert/strict";
import robots from "@/app/robots";

const { rules } = robots();
const groups = (Array.isArray(rules) ? rules : [rules]).map((g) => ({
  agents: [g.userAgent ?? "*"].flat().map((a) => a.toLowerCase()),
  allow: [g.allow ?? []].flat(),
  disallow: [g.disallow ?? []].flat(),
}));

// Règle la plus longue gagnante, comme les moteurs ; « $ » en fin de règle = adresse exacte.
function allowed(agent: string, path: string): boolean {
  const group = groups.find((g) => g.agents.includes(agent.toLowerCase())) ?? groups.find((g) => g.agents.includes("*"))!;
  const best = (list: string[]) =>
    Math.max(-1, ...list.filter((r) => (r.endsWith("$") ? path === r.slice(0, -1) : path.startsWith(r))).map((r) => r.length));
  return best(group.allow) >= best(group.disallow);
}

const id = "000816f5-8871-40a3-a2ca-7a300188b1e9";
const fiches = [`/offres/apprenti-serveur-h-f-${id}`, `/offres/alternance-vendeur-${id}`, `/offres/stage-marketing-${id}`, `/offres/cdi-vendeur-${id}`, `/offres/${id}`];
const pages = ["/", "/offres", "/offres/alternance", "/offres/stage", "/offres/cdi", "/offres/cdi/metier/vendeur", "/offres/ville/lyon", "/alternance", "/guides", "/stage-de-3e"];

for (const bot of ["ExaSearchBot", "meta-webindexer", "meta-externalagent", "MJ12bot", "SemrushBot", "PetalBot", "YandexBot", "Amazonbot"]) {
  for (const f of fiches) assert.equal(allowed(bot, f), false, `${bot} ${f}`);
  for (const p of pages) assert.equal(allowed(bot, p), true, `${bot} ${p}`);
  assert.equal(allowed(bot, "/profil"), false);
}
for (const bot of ["Googlebot", "Bingbot", "OAI-SearchBot", "ChatGPT-User", "GPTBot", "PerplexityBot", "facebookexternalhit"]) {
  for (const p of [...fiches, ...pages]) assert.equal(allowed(bot, p), true, `${bot} ${p}`);
  assert.equal(allowed(bot, "/profil"), false);
}
// Un robot n'est nommé que dans un seul groupe.
const named = groups.flatMap((g) => g.agents);
assert.equal(new Set(named).size, named.length);
console.log("robots-fiches : OK");
