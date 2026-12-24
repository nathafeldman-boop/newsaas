import Image from "next/image";

// « Pourquoi choisir Stageio ? » (24/12, Nathan). Publicité comparative : que
// des faits lus sur les pages publiques de chaque site, y compris ce qu'ils
// font bien (suivi, gratuité). À revérifier avant de changer la date.
//   Indeed    : indeed.com/help « Mes emplois », Indeed Apply, Career Scout
//   HelloWork : hellowork.com/fr-fr/outil/lettre-motivation.html, page/application.html
//   JobTeaser : helpcenter.jobteaser.com (postuler, mes candidatures)
const CHECKED = "24 décembre 2026";

type Cell = { ok?: boolean; text: string };
const ROWS: { label: string; stageio: string; others: [Cell, Cell, Cell] }[] = [
  { label: "Trouver une offre", stageio: "Tu swipes", others: [{ text: "Recherche" }, { text: "Recherche, alertes" }, { text: "Recherche, alertes" }] },
  { label: "Lettre de motivation", stageio: "Écrite d'après l'annonce", others: [{ text: "Conseils, modèles" }, { text: "Formulaire à remplir" }, { text: "À toi de l'écrire" }] },
  { label: "Envoi de la candidature", stageio: "Part au like, avec Stageio Auto", others: [{ text: "Offre par offre" }, { text: "Offre par offre" }, { text: "Offre par offre" }] },
  { label: "Offre vue sur un autre site", stageio: "Colle le lien, lettre prête", others: [{ text: "—" }, { text: "—" }, { text: "—" }] },
  { label: "Suivi des candidatures", stageio: "Oui", others: [{ ok: true, text: "Oui" }, { ok: true, text: "Oui" }, { ok: true, text: "Oui" }] },
  { label: "Prix", stageio: "Voir est gratuit, postuler est Premium", others: [{ ok: true, text: "Gratuit" }, { ok: true, text: "Gratuit" }, { ok: true, text: "Gratuit" }] },
];

const css = `
.vs{padding:64px 0 0}
.vs-in{max-width:1000px;margin:0 auto;padding:0 14px}
.vs h2{font-size:30px;line-height:1.12;font-weight:800;letter-spacing:-.02em;margin:0 0 24px;text-align:center}
.vs-t{position:relative;width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed}
.vs-t th,.vs-t td{padding:8px 5px;text-align:center;vertical-align:middle;font-size:12px;line-height:1.25;font-weight:600;overflow-wrap:break-word}
.vs-t thead th{height:62px;font-size:12px;font-weight:800;color:color-mix(in srgb,var(--color-text) 65%,transparent)}
.vs-l th{padding:16px 6px 4px;text-align:left;font-size:14.5px;font-weight:800;color:var(--color-text)}
.vs-t .vs-me{width:37%;background:#0b7a43;color:#fff;font-size:13.5px;font-weight:800;padding:11px 8px}
.vs-t thead .vs-me{border-radius:20px 20px 0 0}
.vs-t tbody:last-child .vs-c .vs-me{border-radius:0 0 20px 20px;padding-bottom:18px}
.vs-l .vs-fill{background:#0b7a43}
.vs-c td:not(.vs-me){color:color-mix(in srgb,var(--color-text) 72%,transparent);border-bottom:1px solid var(--color-divider)}
.vs-c .vs-ok{color:var(--color-accent-700);font-weight:800}
.vs-note{margin:16px auto 0;font-size:12px;line-height:1.5;color:color-mix(in srgb,var(--color-text) 60%,transparent);max-width:80ch}
.vs-d{display:none}
@media (max-width:759px){.vs-t{display:block}.vs-t thead,.vs-t tbody{display:block}.vs-t tr{display:grid;grid-template-columns:37% 1fr 1fr 1fr}.vs-l th{grid-column:1/-1}.vs-l .vs-fill{display:none}.vs-t .vs-me{width:auto}.vs-t th,.vs-t td{display:flex;align-items:center;justify-content:center}.vs-l th{justify-content:flex-start}.vs-t .vs-d{display:none}.vs-t thead .vs-me{border-radius:16px}.vs-c .vs-me,.vs-t tbody:last-child .vs-c .vs-me{border-radius:14px;padding:11px 8px}}
@media (min-width:760px){.vs h2{font-size:42px}.vs-l{display:none}.vs-d{display:table-cell}.vs-t .vs-me{width:26%;font-size:16px;padding:18px 14px}.vs-t th,.vs-t td{font-size:14.5px;padding:18px 12px}.vs-t thead th{font-size:16px}.vs-c th.vs-d{text-align:left;font-weight:800;border-bottom:1px solid var(--color-divider)}}
`;

export function Comparison() {
  return (
    <section className="vs">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div className="vs-in">
        <h2>Pourquoi choisir Stageio ?</h2>
        <table className="vs-t">
          <thead>
            <tr>
              <td className="vs-d" />
              <th scope="col" className="vs-me">
                <Image src="/logo-fond-sombre.svg" alt="Stageio" width={90} height={26} unoptimized style={{ display: "inline-block" }} />
              </th>
              <th scope="col">Indeed</th>
              <th scope="col">HelloWork</th>
              <th scope="col">JobTeaser</th>
            </tr>
          </thead>
          {ROWS.map((r) => (
            <tbody key={r.label}>
              <tr className="vs-l" aria-hidden>
                <th colSpan={4}>{r.label}</th>
              </tr>
              <tr className="vs-c">
                <th scope="row" className="vs-d">
                  {r.label}
                </th>
                <td className="vs-me">{r.stageio}</td>
                {r.others.map((c, i) => (
                  <td key={i} className={c.ok ? "vs-ok" : undefined}>
                    {c.text}
                  </td>
                ))}
              </tr>
            </tbody>
          ))}
        </table>
        <p className="vs-note">
          D&apos;après les pages publiques de chaque site, lues le {CHECKED}. « — » : fonction que nous n&apos;y avons pas trouvée. L&apos;envoi au like demande la formule Stageio Auto et une offre qui accepte les candidatures par email ou par La bonne alternance. Les marques citées appartiennent à leurs propriétaires.
        </p>
      </div>
    </section>
  );
}
