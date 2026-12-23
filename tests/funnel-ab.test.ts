import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { funnelGroup, funnelGroupOf, funnelSeen, FUNNEL_AB_START } from "../src/lib/ab/funnel";

const counts: Record<string, number> = { current: 0, oct31: 0, stageia: 0, jowbly: 0 };
for (let i = 0; i < 8000; i++) counts[funnelGroupOf(randomUUID())]++;
for (const g of Object.keys(counts)) assert.ok(counts[g] > 1800 && counts[g] < 2200, `${g} ${counts[g]}/8000`);

const id = randomUUID();
const during = "2026-12-20T10:00:00Z";
const served = (u: string) => (({ jowbly: "oct31", stageia: "current" }) as Record<string, string>)[funnelGroupOf(u)] ?? funnelGroupOf(u);
assert.equal(funnelGroup(id, during), served(id));
assert.equal(funnelGroup(id, "2026-12-10T10:00:00Z"), "current");
assert.equal(funnelGroup(id, null), "current");
assert.equal(funnelGroup(id, FUNNEL_AB_START), served(id));
for (let i = 0; i < 200; i++) assert.ok(["current", "oct31"].includes(funnelGroup(randomUUID(), during)));
assert.equal(funnelGroup(id, "2026-12-31T00:00:00Z"), "current");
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
}
console.log("funnel-ab : OK");
