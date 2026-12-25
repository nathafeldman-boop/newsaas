import Link from "next/link";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";
import { SCHOOL_STAGES, SCHOOL_STAGE_IDS, schoolStageLetter } from "@/lib/schoolStage/levels";
import { SCHOOL_SECTORS } from "@/lib/schoolStage/companies";
import type { SchoolStageLevel } from "@/types/database";
import { SCHOOL_CITY_SLUGS, schoolCity, schoolCityOffers } from "@/lib/schoolStage/cityPage";
import { getGuide } from "@/lib/guides/guidesData";
import { safeJsonLd } from "@/lib/seo/jsonLd";
import { GuideText } from "@/components/guides/GuideText";

// Pages guides publiques des stages scolaires (18/11). Uniquement des faits
// vérifiés sur education.gouv.fr / eduscol le 18/11 (voir levels.ts) ; pour
// les dates exactes, on renvoie toujours à l'établissement.

type Guide = { title: string; description: string; intro: string; facts: string[]; tips: string[] };

export const GUIDES: Record<SchoolStageLevel, Guide> = {
  "3e": {
    title: "Stage de 3e 2027 : offres de stage d'observation près de chez toi",
    description: "Trouve ton stage d'observation de 3e : des offres près de chez toi dans près de 200 villes, un modèle de lettre de demande, les règles et les horaires.",
    intro: "En 3e, tu fais un stage d'observation obligatoire en entreprise, dans une association ou un service public. Le plus dur : trouver où le faire.",
    facts: [
      "Il est obligatoire pour les élèves de 3e et dure en général 5 jours.",
      "Tes dates sont fixées par ton collège : demande-les avant de contacter les entreprises.",
      "Une convention de stage est signée par ton collège, l'entreprise et tes parents.",
      "L'État publie aussi des offres sur la plateforme 1élève1stage (connexion avec ÉduConnect).",
    ],
    tips: [
      "Commence tôt : les places dans les entreprises proches partent vite.",
      "Contacte plusieurs entreprises en même temps, pas une seule.",
      "Le mieux : passer déposer ta lettre en main propre, ou appeler pour demander à qui l'envoyer.",
    ],
  },
  seconde: {
    title: "Stage de seconde 2027 : dates (14-25 juin) et offres près de chez toi",
    description: "Trouve ton stage de seconde 2027 (14 au 25 juin, obligatoire) : des offres dans près de 200 villes, un modèle de lettre de demande et les règles à connaître.",
    intro: "En seconde générale et technologique, tu fais un stage d'observation de deux semaines en fin d'année. Les entreprises reçoivent beaucoup de demandes en même temps : mieux vaut s'y prendre tôt.",
    facts: [
      "Le stage dure deux semaines, sur les deux dernières semaines de juin. Pour 2027, les dates annoncées sont du 14 au 25 juin : fais-les confirmer par ton lycée (en 2026, c'était du 15 au 26 juin).",
      "Les dates exactes de chaque année sont fixées par le ministère : ton lycée te les donne.",
      "Une convention de stage est signée par ton lycée, la structure d'accueil et tes parents.",
      "Des offres sont publiées sur la plateforme de l'État 1élève1stage.",
    ],
    tips: [
      "Tous les élèves de seconde cherchent en même temps : contacte les entreprises dès l'hiver.",
      "Vise un secteur qui t'aide à choisir tes spécialités ou ton orientation.",
      "Relance poliment au bout d'une semaine sans réponse.",
    ],
  },
  premiere: {
    title: "Stage de 1re : trouver une entreprise pour ton stage",
    description: "Stage en 1re : quand il est prévu, la convention, une lettre de demande prête et des entreprises près de chez toi.",
    intro: "En 1re générale, il n'y a pas de stage obligatoire. Certaines filières en prévoient un, et tu peux aussi en chercher un pour découvrir un métier. Dans tous les cas, ton lycée doit être d'accord et signer une convention.",
    facts: [
      "Pas de stage obligatoire en 1re générale : vérifie avec ton lycée si ta filière en prévoit un.",
      "En bac professionnel, les stages s'appellent des PFMP (voir notre page bac pro).",
      "Sans convention signée par ton lycée, l'entreprise ne peut pas t'accueillir.",
    ],
    tips: [
      "Demande d'abord à ton lycée les dates possibles et la convention.",
      "Explique dans ta lettre ce que tu veux découvrir : c'est ce qui donne envie de te prendre.",
      "Contacte plusieurs entreprises en même temps.",
    ],
  },
  bac_pro: {
    title: "Stage de bac pro (PFMP) : trouver ton entreprise",
    description: "PFMP du bac pro : comment trouver ton entreprise, la convention, une lettre de demande prête et des entreprises près de chez toi.",
    intro: "En bac pro, tes stages s'appellent des PFMP (périodes de formation en milieu professionnel). Elles sont réparties sur les trois années, et c'est souvent à toi de trouver l'entreprise.",
    facts: [
      "Les PFMP sont réparties sur les trois années du bac pro ; ton lycée fixe leurs dates.",
      "L'entreprise doit correspondre à ta spécialité : demande à ton professeur référent.",
      "Une convention est signée par ton lycée, l'entreprise et toi (et tes parents si tu es mineur).",
    ],
    tips: [
      "Cherche dans le métier de ta spécialité, près de chez toi ou de ton lycée.",
      "Une entreprise qui t'a bien accueilli peut te reprendre pour la PFMP suivante, ou en alternance après le bac.",
      "Contacte plusieurs entreprises en même temps et relance au bout d'une semaine.",
    ],
  },
};

export function schoolGuideMetadata(level: SchoolStageLevel): Metadata {
  const g = GUIDES[level];
  const url = `${SITE_URL}/${SCHOOL_STAGES[level].slug}`;
  return { title: g.title, description: g.description, alternates: { canonical: url }, openGraph: { title: g.title, description: g.description, url } };
}

const muted = { color: "color-mix(in srgb, var(--color-text) 66%, transparent)" } as const;

// Grandes villes mises en avant sur la page nationale (9/12, audit SEO :
// Paris et Lyon sont nos plus grosses villes et nos moins bonnes positions).
const BIG_CITIES = ["paris", "lyon", "marseille", "toulouse", "bordeaux", "lille", "nantes", "nice", "montpellier", "strasbourg", "rennes", "grenoble"];
// Villes dont on montre quelques offres directement sur la page nationale.
const SHOWCASE_CITIES = BIG_CITIES.slice(0, 6);
// Guide détaillé fusionné dans la page (voir GUIDE_HUBS, guidesData.ts).
const MERGED_GUIDE: Partial<Record<SchoolStageLevel, string>> = { "3e": "stage-de-3e", seconde: "stage-de-seconde" };

function Section({ heading, paragraphs, list }: { heading: string; paragraphs?: string[]; list?: string[] }) {
  return (
    <section>
      <h2 style={{ fontSize: 21, margin: "28px 0 8px" }}>{heading}</h2>
      {paragraphs?.map((p) => (
        <p key={p} style={{ fontSize: 15, lineHeight: 1.6, margin: "0 0 8px" }}>
          <GuideText text={p} />
        </p>
      ))}
      {list && (
        <ul style={{ margin: 0, paddingLeft: 20, fontSize: 15, lineHeight: 1.6, listStyle: "disc" }}>
          {list.map((item) => (
            <li key={item}>
              <GuideText text={item} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export async function SchoolStageGuide({ level }: { level: SchoolStageLevel }) {
  const g = GUIDES[level];
  const info = SCHOOL_STAGES[level];
  const guide = MERGED_GUIDE[level] ? getGuide(MERGED_GUIDE[level]) : undefined;
  const cities = (await Promise.all(SCHOOL_CITY_SLUGS.map(async (slug) => ({ slug, name: (await schoolCity(slug)).name })))).sort((a, b) => a.name.localeCompare(b.name, "fr"));
  const names = new Map(cities.map((c) => [c.slug, c.name]));
  const showcase = (
    await Promise.all(SHOWCASE_CITIES.map(async (slug) => ({ slug, name: names.get(slug) ?? slug, offers: await schoolCityOffers(level, slug) })))
  ).filter((c) => c.offers && c.offers.length > 0);
  const example = schoolStageLetter({ level, fullName: null, company: "[nom de l'entreprise]", activity: null });
  // Le modèle de message du guide fait doublon avec la lettre générée plus bas.
  const sections = guide?.sections.filter((sec) => !/modèle de message/i.test(sec.heading)) ?? [];
  const faq = guide?.faq ?? [];
  const url = `${SITE_URL}/${info.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Stageio", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: info.label, item: url },
        ],
      },
      ...(faq.length > 0
        ? [{ "@type": "FAQPage", mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }]
        : []),
    ],
  };
  return (
    <main className="mx-auto w-full max-w-[760px] px-5 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <p className="tag tag-accent" style={{ fontSize: 12.5 }}>
        {info.label}
      </p>
      <h1 style={{ fontSize: 30, margin: "12px 0 0", lineHeight: 1.15 }}>{g.title}</h1>
      <p style={{ fontSize: 16, lineHeight: 1.55, margin: "12px 0 0", ...muted }}>{guide?.intro[0] ?? g.intro}</p>

      <p style={{ fontSize: 14, lineHeight: 1.9, margin: "16px 0 0" }}>
        <strong>Dans ta ville :</strong>{" "}
        {BIG_CITIES.map((slug, i) => (
          <span key={slug}>
            {i > 0 ? " · " : ""}
            <Link href={`/${info.slug}/${slug}`}>{names.get(slug) ?? slug}</Link>
          </span>
        ))}{" "}
        · <a href="#toutes-les-villes">toutes les villes</a>
      </p>

      <div className="card elev-sm mt-6" style={{ padding: "var(--space-6)", background: "color-mix(in srgb, var(--color-accent) 8%, var(--color-surface))" }}>
        <p style={{ margin: 0, fontWeight: 800, fontSize: 17 }}>Les offres de stage et les entreprises près de chez toi, avec ta lettre</p>
        <p style={{ margin: "6px 0 0", fontSize: 14, lineHeight: 1.5, ...muted }}>
          Tu swipes les offres de stage de ta classe près de chez toi (offres de la plateforme 1élève1stage pour la 3e et la seconde) et des
          entreprises à contacter ({SCHOOL_SECTORS.slice(0, 4).map((s) => s.label.toLowerCase()).join(", ")}…), et Stageio prépare ta lettre. À l&apos;inscription, choisis « {info.label} ».
        </p>
        <Link href="/inscription" className="btn btn-primary" style={{ marginTop: 14, display: "inline-flex" }}>
          Trouver mon stage
        </Link>
      </div>

      {guide ? (
        sections.slice(0, 2).map((sec) => <Section key={sec.heading} {...sec} />)
      ) : (
        <>
          <Section heading="Ce qu'il faut savoir" list={g.facts} />
          <Section heading="Nos conseils pour trouver vite" list={g.tips} />
        </>
      )}

      {showcase.length > 0 && (
        <section>
          <h2 style={{ fontSize: 21, margin: "32px 0 6px" }}>Offres de {info.label.toLowerCase()} dans les grandes villes</h2>
          <p style={{ fontSize: 13.5, margin: "0 0 12px", ...muted }}>
            Offres publiées sur 1élève1stage (ministère de l&apos;Éducation nationale), dans un rayon de 25 km, relevées chaque jour. Toutes les offres de ta ville sont sur sa page.
          </p>
          <div style={{ display: "grid", gap: 14 }}>
            {showcase.map((c) => (
              <div key={c.slug} className="card" style={{ padding: "14px 16px" }}>
                <p style={{ margin: 0, fontWeight: 800, fontSize: 16 }}>
                  <Link href={`/${info.slug}/${c.slug}`}>
                    {info.label} à {c.name} : {c.offers!.length >= 120 ? "plus de 120" : c.offers!.length} offres
                  </Link>
                </p>
                <ul style={{ margin: "6px 0 0", paddingLeft: 20, fontSize: 14, lineHeight: 1.55, listStyle: "disc" }}>
                  {c.offers!.slice(0, 3).map((o) => (
                    <li key={o.id}>
                      {o.title} · <span style={muted}>{[o.company, o.city].filter(Boolean).join(", ")}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {sections.slice(2).map((sec) => (
        <Section key={sec.heading} {...sec} />
      ))}
      {guide && <Section heading="Nos conseils pour trouver vite" list={g.tips} />}

      <h2 style={{ fontSize: 21, margin: "28px 0 8px" }}>Modèle de lettre de demande de stage</h2>
      <pre className="card" style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", fontSize: 14, lineHeight: 1.55, padding: 18, margin: 0 }}>
        {example}
      </pre>
      <p style={{ fontSize: 13.5, margin: "8px 0 0", ...muted }}>
        Sur Stageio, cette lettre est remplie pour chaque entreprise que tu choisis. <Link href="/guides/demande-de-stage">Plus de modèles de demande de stage</Link>.
      </p>

      {faq.length > 0 && (
        <section>
          <h2 style={{ fontSize: 21, margin: "28px 0 8px" }}>Questions fréquentes</h2>
          {faq.map((f) => (
            <div key={f.q} style={{ marginTop: 12 }}>
              <h3 style={{ fontSize: 16, margin: 0 }}>{f.q}</h3>
              <p style={{ fontSize: 14.5, lineHeight: 1.55, margin: "4px 0 0", ...muted }}>{f.a}</p>
            </div>
          ))}
        </section>
      )}

      {level === "3e" && (
        <p style={{ fontSize: 14, lineHeight: 1.8, margin: "20px 0 0" }}>
          <strong>Pour t&apos;aider :</strong> <Link href="/guides/entreprises-stage-de-3e">quelles entreprises prennent des stagiaires de 3e</Link> ·{" "}
          <Link href="/guides/lettre-de-motivation-stage-3e">5 exemples de lettre</Link> ·{" "}
          <Link href="/guides/pas-de-stage-de-3e">pas de stage trouvé : que faire</Link> ·{" "}
          <Link href="/guides/rapport-de-stage-3e">rapport de stage de 3e</Link>
        </p>
      )}

      <h2 id="toutes-les-villes" style={{ fontSize: 21, margin: "28px 0 8px" }}>
        {info.label} dans ta ville
      </h2>
      <p style={{ fontSize: 14, lineHeight: 1.8, margin: 0 }}>
        {cities.map((c, i) => (
          <span key={c.slug}>
            {i > 0 ? " · " : ""}
            <Link href={`/${info.slug}/${c.slug}`}>{c.name}</Link>
          </span>
        ))}
      </p>

      <p style={{ fontSize: 13, margin: "24px 0 0", ...muted }}>
        Sources :{" "}
        {guide?.sources?.length
          ? guide.sources.map((src, i) => (
              <span key={src.url}>
                {i > 0 ? ", " : ""}
                <a href={src.url} target="_blank" rel="noreferrer">
                  {src.label}
                </a>
              </span>
            ))
          : "education.gouv.fr et eduscol"}
        . Offres publiées par l&apos;État :{" "}
        <a href="https://1eleve1stage.education.gouv.fr" target="_blank" rel="noreferrer">
          1élève1stage
        </a>
        .
      </p>
      <p style={{ fontSize: 13.5, margin: "16px 0 0" }}>
        Autres stages :{" "}
        {SCHOOL_STAGE_IDS.filter((id) => id !== level).map((id, i) => (
          <span key={id}>
            {i > 0 ? " · " : ""}
            <Link href={`/${SCHOOL_STAGES[id].slug}`}>{SCHOOL_STAGES[id].label}</Link>
          </span>
        ))}
      </p>
    </main>
  );
}
