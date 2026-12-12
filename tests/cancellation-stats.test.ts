import assert from "node:assert/strict";
import { countReasons, latestPerUser } from "../src/lib/admin/cancellationStats";

const rows = [
  { user_id: "a", reason: "Trop cher", created_at: "2026-10-01" },
  { user_id: "a", reason: "J'ai trouvé mon alternance", created_at: "2026-10-03" },
  { user_id: "a", reason: "J'ai trouvé mon alternance", created_at: "2026-10-02" },
  { user_id: "b", reason: "Trop cher", created_at: "2026-10-04" },
];
const one = latestPerUser(rows);
assert.equal(one.length, 2);
assert.equal(one.find((r) => r.user_id === "a")?.created_at, "2026-10-03");
assert.deepEqual(countReasons(one), [
  { reason: "J'ai trouvé mon alternance", count: 1 },
  { reason: "Trop cher", count: 1 },
].sort((x, y) => y.count - x.count || 0));
assert.deepEqual(countReasons([]), []);
console.log("cancellation-stats ok");
