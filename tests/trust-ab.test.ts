import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { trustVariant } from "../src/lib/ab/trust";
import { exitOfferVariant } from "../src/lib/ab/exitOffer";
import { funnelGroupOf } from "../src/lib/ab/funnel";
import { priceGroup } from "../src/lib/pricing/plans";

const id = "6f1c2d3e-0000-4000-8000-0000000000a2";
assert.equal(trustVariant(id), trustVariant(id.toUpperCase()));

// Moitié-moitié, y compris à l'intérieur de chaque groupe des autres tests.
const N = 40000;
const groups = new Map<string, [number, number]>();
for (let i = 0; i < N; i++) {
  const u = randomUUID();
  const b = trustVariant(u) === "confiance" ? 1 : 0;
  for (const g of ["tous", `sortie:${exitOfferVariant(u)}`, `prix:${priceGroup(u)}`, `funnel:${funnelGroupOf(u)}`]) {
    const t = groups.get(g) ?? [0, 0];
    t[0] += b;
    t[1]++;
    groups.set(g, t);
  }
}
for (const [g, [b, n]] of groups) assert.ok(Math.abs(b / n - 0.5) < 0.03, `${g} : ${b}/${n}`);
console.log("trust-ab : OK");
