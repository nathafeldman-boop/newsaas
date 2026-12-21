import { NextResponse, type NextRequest } from "next/server";
import { readServiceAccount } from "@/lib/seo/googleIndexing";
import { weeklyComparison, type PageDelta } from "@/lib/seo/seoLoop";
import { getResendClient } from "@/lib/resend/client";
import { fromWithName } from "@/lib/resend/sender";

// Boucle SEO hebdomadaire (voir lib/seo/seoLoop.ts) : rapport envoyé à
// contact@stageio.fr, à reprendre avec Claude pour décider quoi reproduire.
export const maxDuration = 60;

const pct = (n: number) => `${(n * 100).toFixed(1)} %`;
const line = (r: PageDelta) =>
  `<li>${r.page.replace("https://www.stageio.fr", "")} : ${r.clicks} clics (avant ${r.prevClicks}), ${r.impressions} impressions, ${pct(r.ctr)}, position ${r.position.toFixed(1)}</li>`;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  }
  const account = readServiceAccount();
  if (!account) return NextResponse.json({ skipped: "GOOGLE_INDEXING_SERVICE_ACCOUNT non configuré." });
  const { site, rows, types } = await weeklyComparison(account);
  const gainers = [...rows].sort((a, b) => b.clicks - b.prevClicks - (a.clicks - a.prevClicks)).slice(0, 10);
  const losers = [...rows].sort((a, b) => a.clicks - a.prevClicks - (b.clicks - b.prevClicks)).slice(0, 10);
  const lowCtr = rows.filter((r) => r.impressions >= 100 && r.ctr < 0.02).sort((a, b) => b.impressions - a.impressions).slice(0, 10);
  const totals = rows.reduce((t, r) => ({ c: t.c + r.clicks, i: t.i + r.impressions, pc: t.pc + r.prevClicks, pi: t.pi + r.prevImpressions }), { c: 0, i: 0, pc: 0, pi: 0 });
  const summary = { site, pages: rows.length, clicks: totals.c, prevClicks: totals.pc, impressions: totals.i, prevImpressions: totals.pi };
  console.log(`seo-loop: ${JSON.stringify(summary)}`);
  const fromEmail = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
  await getResendClient().emails.send({
    from: fromWithName("Stageio", fromEmail),
    to: "contact@stageio.fr",
    subject: `Boucle SEO : ${totals.c} clics (semaine d'avant ${totals.pc}), ${totals.i} impressions`,
    html: `<p>Semaine passée contre la précédente (Search Console, ${site}).</p>
<h3>Par type de page</h3><ul>${types.slice(0, 12).map((t) => `<li>${t.type} : ${t.clicks} clics (avant ${t.prevClicks}), ${t.impressions} impressions, ${pct(t.ctr)}, ${t.pages} pages</li>`).join("")}</ul>
<h3>Pages qui gagnent (à reproduire)</h3><ul>${gainers.map(line).join("")}</ul>
<h3>Pages qui perdent</h3><ul>${losers.map(line).join("")}</ul>
<h3>Beaucoup vues, peu cliquées (titre à revoir)</h3><ul>${lowCtr.map(line).join("")}</ul>`,
  });
  return NextResponse.json(summary);
}
