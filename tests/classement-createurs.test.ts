import assert from "node:assert/strict";
import { buildLeaderboards, contestViews, publicName } from "../src/lib/creators/leaderboard";

const contest = { start: Date.parse("2026-12-09T00:00:00+01:00"), end: Date.parse("2026-12-26T23:59:59+01:00"), label: "" };
const creators = [
  { id: "a", name: "Léa Martin" },
  { id: "b", name: "Tom" },
  { id: "c", name: "Sans Vidéo" },
];
const videos = [
  { id: "v1", creator_id: "a", views: 10_000, added_at: "2026-11-20T10:00:00Z" },
  { id: "v2", creator_id: "b", views: 3_000, added_at: "2026-12-10T10:00:00Z" },
  { id: "v3", creator_id: "a", views: 500, added_at: "2026-12-27T10:00:00Z" },
];
const baselines = new Map([["v1", 9_000]]);
const { allTime, contest: board } = buildLeaderboards(creators, videos, baselines, contest);

// Général : toutes les vues ; seuls les créateurs avec une vidéo apparaissent.
assert.deepEqual(allTime.map((r) => [r.creatorId, r.views]), [["a", 10_500], ["b", 3_000]]);
// Concours : vues depuis le début (v1 : 1 000), vidéo postée pendant (v2 : 3 000), après la fin : rien.
assert.deepEqual(board.map((r) => [r.creatorId, r.views]), [["b", 3_000], ["a", 1_000]]);
assert.equal(contestViews(videos[0], 9_000, contest, 9_500), 500, "une fois fini, on lit les vues de la fin");
assert.equal(publicName("Léa Martin"), "Léa M.");
assert.equal(publicName("Tom"), "Tom");
console.log("classement-createurs : OK");
