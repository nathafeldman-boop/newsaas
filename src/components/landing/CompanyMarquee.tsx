import type { CompanyLogo } from "@/lib/landing/companyLogos";

// Bandeau d'entreprises qui défile (24/12, Nathan) : deux lignes, en sens inverse.
const css = `
.cm{padding:56px 0 8px;overflow:hidden}
.cm h2{text-align:center;font-size:28px;line-height:1.15;font-weight:800;letter-spacing:-.02em;margin:0 auto;padding:0 20px;max-width:22ch}
.cm-row{display:flex;width:max-content;margin-top:14px;animation:cmgo 38s linear infinite}
.cm-row.cm-back{animation-direction:reverse;animation-duration:46s}
.cm-view{margin-top:24px;-webkit-mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent);mask-image:linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)}
.cm-set{display:flex;list-style:none;margin:0;padding:0}
.cm-set li{display:flex;align-items:center;gap:12px;margin-right:12px;height:68px;padding:0 22px;border-radius:20px;background:var(--color-surface,#fff);box-shadow:0 1px 2px rgba(19,43,51,.08);font-weight:800;font-size:17px;white-space:nowrap}
.cm-view:hover .cm-row{animation-play-state:paused}
@keyframes cmgo{to{transform:translateX(-50%)}}
.cm small{display:block;text-align:center;margin:16px auto 0;padding:0 20px;font-size:12px;color:color-mix(in srgb,var(--color-text) 60%,transparent)}
@media (min-width:900px){.cm h2{font-size:38px}.cm-set li{height:78px;font-size:19px}}
@media (prefers-reduced-motion:reduce){.cm-row{animation:none}.cm-view{overflow-x:auto}}
`;

function Row({ list, back }: { list: CompanyLogo[]; back?: boolean }) {
  return (
    <div className={`cm-row${back ? " cm-back" : ""}`}>
      {[0, 1, 2, 3].map((copy) => (
        <ul className="cm-set" key={copy} aria-hidden={copy > 0}>
          {list.map((c) => (
            <li key={c.name}>
              <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden fill={c.color}>
                <path d={c.path} />
              </svg>
              {c.name}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

export function CompanyMarquee({ companies }: { companies: CompanyLogo[] }) {
  if (companies.length < 6) return null;
  const half = Math.ceil(companies.length / 2);
  return (
    <section className="cm">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <h2>Postule chez ceux qui recrutent vraiment.</h2>
      <div className="cm-view">
        <Row list={companies.slice(0, half)} />
        <Row list={companies.slice(half)} back />
      </div>
      <small>Entreprises ou magasins de l&apos;enseigne avec au moins une offre en ligne sur Stageio. Ce ne sont pas des partenaires.</small>
    </section>
  );
}
