import { createAdminClient } from "@/lib/supabase/admin";

// Classement des créateurs (9/12, Nathan : « un classement all time et un
// classement pour le concours […] on met tous les créateurs qui ont déjà
// posté une vidéo »). Classés par vues. Les créateurs voient le classement du
// concours ; l'admin voit les deux.

// Concours : du 9 décembre 0 h au 26 décembre 23 h 59 (heure de Paris).
export const CONTEST = {
  start: Date.parse("2026-12-09T00:00:00+01:00"),
  end: Date.parse("2026-12-26T23:59:59+01:00"),
  label: "jusqu'au 26 décembre",
};

export type LeaderRow = { creatorId: string; name: string; videos: number; views: number };
export type Leaderboards = { allTime: LeaderRow[]; contest: LeaderRow[] };

type VideoRow = { id: string; creator_id: string; views: number | null; added_at: string };
type SnapRow = { video_id: string; checked_at: string; views: number };

/** Vues d'une vidéo pendant le concours : vues actuelles moins celles relevées au début (0 si postée pendant le concours). */
export function contestViews(video: VideoRow, baseline: number | undefined, contest = CONTEST, atEnd?: number): number {
  if (Date.parse(video.added_at) > contest.end) return 0;
  return Math.max(0, (atEnd ?? video.views ?? 0) - (baseline ?? 0));
}

// endViews : vues relevées à la fin du concours (une fois fini, le classement ne bouge plus).
export function buildLeaderboards(creators: { id: string; name: string }[], videos: VideoRow[], baselines: Map<string, number>, contest = CONTEST, endViews?: Map<string, number>): Leaderboards {
  const names = new Map(creators.map((c) => [c.id, c.name]));
  const all = new Map<string, LeaderRow>();
  const cont = new Map<string, LeaderRow>();
  for (const v of videos) {
    const name = names.get(v.creator_id);
    if (!name) continue;
    const a = all.get(v.creator_id) ?? { creatorId: v.creator_id, name, videos: 0, views: 0 };
    a.videos += 1;
    a.views += v.views ?? 0;
    all.set(v.creator_id, a);
    const c = cont.get(v.creator_id) ?? { creatorId: v.creator_id, name, videos: 0, views: 0 };
    if (Date.parse(v.added_at) <= contest.end) c.videos += 1;
    c.views += contestViews(v, baselines.get(v.id), contest, endViews?.get(v.id));
    cont.set(v.creator_id, c);
  }
  const sort = (rows: LeaderRow[]) => rows.sort((x, y) => y.views - x.views || y.videos - x.videos || x.name.localeCompare(y.name, "fr"));
  return { allTime: sort([...all.values()]), contest: sort([...cont.values()]) };
}

/** Prénom et initiale du nom : ce que les créateurs voient des autres. */
export function publicName(name: string): string {
  const [first, ...rest] = name.trim().split(/\s+/);
  const initial = rest.find(Boolean)?.[0];
  return initial ? `${first} ${initial.toUpperCase()}.` : first;
}

export async function loadLeaderboards(): Promise<Leaderboards> {
  const admin = createAdminClient();
  const startIso = new Date(CONTEST.start).toISOString();
  const [{ data: creators }, { data: videos }, { data: snaps }] = await Promise.all([
    admin.from("creators").select("id, name").limit(2000),
    admin.from("creator_videos").select("id, creator_id, views, added_at").limit(5000),
    // Dernier relevé avant le début du concours, vidéo par vidéo (le plus récent d'abord).
    admin.from("creator_video_views").select("video_id, checked_at, views").lte("checked_at", startIso).order("checked_at", { ascending: false }).limit(20_000),
  ]);
  const latest = (rows: SnapRow[]) => {
    const out = new Map<string, number>();
    for (const s of rows) if (!out.has(s.video_id)) out.set(s.video_id, s.views);
    return out;
  };
  const baselines = latest((snaps ?? []) as SnapRow[]);
  let endViews: Map<string, number> | undefined;
  if (Date.now() > CONTEST.end) {
    const { data: endSnaps } = await admin
      .from("creator_video_views")
      .select("video_id, checked_at, views")
      .lte("checked_at", new Date(CONTEST.end).toISOString())
      .order("checked_at", { ascending: false })
      .limit(20_000);
    endViews = latest((endSnaps ?? []) as SnapRow[]);
  }
  return buildLeaderboards(creators ?? [], (videos ?? []) as VideoRow[], baselines, CONTEST, endViews);
}
