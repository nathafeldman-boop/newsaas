import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { funnelGroup, funnelGroupOf, funnelSeen, FUNNEL_AB_START } from "../src/lib/ab/funnel";

const counts: Record<string, number> = { current: 0, oct31: 0, stageia: 0, jowbly: 0 };
for (let i = 0; i < 8000; i++) counts[funnelGroupOf(randomUUID())]++;
for (const g of Object.keys(counts)) assert.ok(counts[g] > 1800 && counts[g] < 2200, `${g} ${counts[g]}/8000`);

const id = randomUUID();
const during = "2026-12-20T10:00:00Z";
const served = (u: string) => (({ jowbly: "oct31", stageia: "current" }) as Record<string, string>)[funnelGroupOf(u)] ?? funnelGroupOf(u);
// 1/1/2027 : le funnel du 31 octobre pour tout le monde, quelle que soit la date du compte.
for (const at of [during, "2026-12-10T10:00:00Z", "2027-02-01T10:00:00Z", FUNNEL_AB_START, null]) assert.equal(funnelGroup(id, at), "oct31");
// Indépendant du groupe de prix (1er octet) : les 4 groupes existent dans chaque groupe de prix.
const seen = new Set<string>();
for (let i = 0; i < 400; i++) {
  const u = randomUUID();
  if (parseInt(u.slice(0, 2), 16) < 128) seen.add(funnelGroupOf(u));
}
assert.equal(seen.size, 4);
// Stats : le funnel vu tient compte du retrait du 21/12.
for (let i = 0; i < 200; i++) {
  const u = randomUUID();
  assert.equal(funnelSeen(u, "2026-12-18T10:00:00Z"), funnelGroupOf(u));
  assert.equal(funnelSeen(u, "2026-12-22T10:00:00.123456+00:00"), served(u));
  assert.equal(funnelSeen(u, "2026-12-10T10:00:00Z"), "current");
  assert.equal(funnelSeen(u, "2026-12-31T10:00:00Z"), "current");
  assert.equal(funnelSeen(u, "2027-01-02T10:00:00Z"), "oct31");
}
console.log("funnel-ab : OK");
