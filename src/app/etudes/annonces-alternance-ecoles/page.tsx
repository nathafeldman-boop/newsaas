import type { Metadata } from "next";
import Link from "next/link";
import { ShareButtons } from "@/components/share/ShareButtons";
import { safeJsonLd } from "@/lib/seo/jsonLd";
import { getSchoolAdsStudy, type StudyLine } from "@/lib/seo/schoolAdsStudy";
import { SITE_URL } from "@/lib/site";

// Étude sur les données propres à Stageio : la page que des médias, des
// forums et des assistants peuvent citer. Aucun annonceur n'est nommé.
export const dynamic = "force-dynamic";

const PATH = "/etudes/annonces-alternance-ecoles";
const PUBLISHED = "2026-12-26";
const fmt = (n: number) => n.toLocaleString("fr-FR");
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export async function generateMetadata(): Promise<Metadata> {
  const study = await getSchoolAdsStudy();
  const title = `Alternance : ${study.pct} % des annonces viennent d'une école, pas d'un employeur`;
  return {
    title,
    description: `Étude Stageio sur ${fmt(study.total)} annonces d'alternance : la part publiée par des écoles et organismes de formation, par métier et par région, et comment les reconnaître.`,
    alternates: { canonical: `${SITE_URL}${PATH}` },
    openGraph: { title, url: `${SITE_URL}${PATH}`, type: "article" },
  };
}

const cell: React.CSSProperties = { padding: "8px 10px", borderBottom: "1px solid var(--color-divider)", textAlign: "left" };
const h2: React.CSSProperties = { fontSize: 21, margin: "40px 0 12px" };
const p: React.CSSProperties = { fontSize: 15, lineHeight: 1.65, margin: "0 0 12px" };

function ShareTable({ kind, lines }: { kind: string; lines: StudyLine[] }) {
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
        <thead>
          <tr>
            <th style={cell}>{kind}</th>
            <th style={cell}>Annonces d&apos;écoles</th>
            <th style={cell}>Annonces étudiées</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.slug}>
              <td style={cell}>
                <Link href={`/alternance/${l.slug}`}>{capitalize(l.label)}</Link>
              </td>
              <td style={cell}>
                <strong>{l.pct} %</strong>
              </td>
              <td style={cell}>{fmt(l.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function SchoolAdsStudyPage() {
  const study = await getSchoolAdsStudy();
  const date = new Date(study.generatedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
  const most = study.metiers[0];
  const least = study.metiers[study.metiers.length - 1];

  const faq = [
    {
      q: "Une annonce d'alternance publiée par une école est-elle une arnaque ?",
      a: "Non, pas en soi. Une école peut vraiment avoir une entreprise partenaire qui recrute. Mais tu postules d'abord à une formation : demande le nom de l'entreprise, la ville et la date de début avant de t'inscrire.",
    },
    {
      q: "Une école peut-elle me faire payer pour une alternance ?",
      a: "En contrat d'apprentissage, la formation est gratuite pour l'apprenti et pour son représentant légal (article L6211-1 du Code du travail).",
    },
    {
      q: "Peut-on commencer sa formation sans entreprise ?",
      a: "Oui, pendant trois mois au plus, de 16 à 29 ans, si aucun employeur ne t'a encore embauché. Tu es alors stagiaire de la formation professionnelle et le CFA t'aide à chercher un employeur (article L6222-12-1 du Code du travail).",
    },
  ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: `Alternance : ${study.pct} % des annonces viennent d'une école, pas d'un employeur`,
      datePublished: PUBLISHED,
      dateModified: study.generatedAt,
      author: { "@type": "Organization", name: "Stageio", url: SITE_URL },
      publisher: { "@type": "Organization", name: "Stageio", logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` } },
      mainEntityOfPage: `${SITE_URL}${PATH}`,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Étude : les annonces d'alternance publiées par des écoles", item: `${SITE_URL}${PATH}` },
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-3xl px-5 py-10 sm:px-9">
      {jsonLd.map((block, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(block) }} />
      ))}
      <nav aria-label="Fil d'Ariane" style={{ fontSize: 13 }}>
        <Link href="/">Accueil</Link>
      </nav>
      <h1 style={{ fontSize: 30, margin: "12px 0 0", lineHeight: 1.2 }}>
        Alternance : {study.pct} % des annonces viennent d&apos;une école, pas d&apos;un employeur
      </h1>
      <p style={{ ...p, margin: "14px 0 0" }}>
        Tu postules, et on te répond avec un dossier d&apos;inscription au lieu d&apos;un entretien ? Ce n&apos;est pas
        toi. Sur les <strong>{fmt(study.total)} annonces d&apos;alternance</strong> en ligne sur Stageio au {date},{" "}
        <strong>{fmt(study.school)}</strong> sont publiées par une école ou un organisme de formation.
      </p>
      <p style={{ fontSize: 12.5, margin: "8px 0 0" }}>Chiffres recalculés chaque jour. Méthode et limites en bas de page.</p>

      <h2 style={h2}>Ce que montrent les chiffres</h2>
      <ul style={{ ...p, paddingLeft: 20, listStyle: "disc" }}>
        <li>
          Quelques annonceurs pèsent très lourd : les 10 plus gros publient <strong>{study.top10Pct} %</strong> des
          annonces d&apos;écoles, sur {fmt(study.advertisers)} écoles et organismes repérés.
        </li>
        {most && least && most.slug !== least.slug && (
          <li>
            Tout dépend du métier : {most.pct} % en {most.label}, contre {least.pct} % en {least.label}.
          </li>
        )}
      </ul>

      <h2 style={h2}>La part des annonces d&apos;écoles par métier</h2>
      <ShareTable kind="Métier" lines={study.metiers} />

      <h2 style={h2}>La part des annonces d&apos;écoles par région</h2>
      <ShareTable kind="Région" lines={study.regions} />

      <h2 style={h2}>Comment reconnaître une annonce d&apos;école</h2>
      <ul style={{ ...p, paddingLeft: 20, listStyle: "disc" }}>
        <li>« Pour une de nos entreprises partenaires », « pour l&apos;un de nos partenaires ».</li>
        <li>« Intégrer notre formation », « rejoindre notre bachelor ».</li>
        <li>Le diplôme et le rythme de cours sont détaillés, mais pas l&apos;entreprise ni son adresse.</li>
        <li>La même annonce existe dans plusieurs villes, presque mot pour mot.</li>
      </ul>

      <h2 style={h2}>Que faire si tu tombes dessus</h2>
      <p style={p}>
        Si tu n&apos;as pas encore d&apos;école, ça peut t&apos;aider. Pose trois questions avant de donner tes
        documents : quelle entreprise recrute, dans quelle ville, et à partir de quand. Si tu as déjà une école, passe à
        l&apos;annonce suivante : on te demandera sûrement d&apos;en changer.
      </p>
      <p style={p}>
        À lire aussi : <Link href="/guides/choisir-son-ecole-en-alternance">bien choisir son école en alternance</Link>,{" "}
        <Link href="/guides/je-ne-trouve-pas-d-alternance">que faire quand tu ne trouves pas d&apos;alternance</Link> et{" "}
        <Link href="/guides/alternance-sans-entreprise">commencer sans entreprise</Link>.
      </p>

      <div className="card elev-sm mt-8" style={{ padding: "var(--space-6)", textAlign: "center" }}>
        <p style={{ fontSize: 15, margin: "0 0 12px" }}>
          Garde ton énergie pour les vrais employeurs. Avec Stageio Premium, les annonces d&apos;écoles repérées sont
          retirées de tes offres.
        </p>
        <Link href="/inscription" className="btn btn-primary">
          Voir les offres près de chez moi
        </Link>
      </div>

      <h2 style={h2}>Questions fréquentes</h2>
      {faq.map((item) => (
        <div key={item.q} style={{ marginBottom: 14 }}>
          <h3 style={{ fontSize: 15.5, margin: "0 0 4px" }}>{item.q}</h3>
          <p style={{ fontSize: 14, margin: 0 }}>{item.a}</p>
        </div>
      ))}
      <p style={{ fontSize: 13, margin: "8px 0 0" }}>
        Sources :{" "}
        <a href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006903991" target="_blank" rel="noopener">
          article L6211-1
        </a>{" "}
        et{" "}
        <a href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000037385961" target="_blank" rel="noopener">
          article L6222-12-1
        </a>{" "}
        du Code du travail (Légifrance).
      </p>

      <h2 style={{ ...h2, fontSize: 17 }}>Méthode et limites</h2>
      <p style={{ fontSize: 13.5, margin: 0, lineHeight: 1.6 }}>
        Annonces d&apos;alternance actives sur Stageio, collectées surtout auprès de France Travail, et aussi
        d&apos;Adzuna et de sites carrières. Ce n&apos;est pas tout le marché : beaucoup d&apos;alternances se trouvent
        sans annonce. Une annonce est comptée comme « d&apos;école » quand le nom de l&apos;annonceur ou les phrases du
        texte le montrent. Ce repérage est automatique, il se trompe donc parfois dans les deux sens : lis le résultat
        comme un ordre de grandeur. Quand le nom de l&apos;annonceur est masqué, l&apos;annonce n&apos;est jamais comptée comme
        venant d&apos;une école. Les groupements d&apos;employeurs (GEIQ) sont comptés comme des employeurs. Métiers et
        régions affichés à partir de 50 annonces.
      </p>
      <p style={{ fontSize: 13.5, margin: "10px 0 0", lineHeight: 1.6 }}>
        Journaliste, blog, association ? Ces chiffres sont libres de reprise avec un lien vers cette page. Une question :{" "}
        <a href="mailto:contact@stageio.fr">contact@stageio.fr</a>. Voir aussi le{" "}
        <Link href="/barometre-alternance-stage">baromètre de l&apos;alternance et des stages</Link>.
      </p>

      <ShareButtons
        title="Partager l'étude"
        url={`${SITE_URL}${PATH}`}
        text={`${study.pct} % des annonces d'alternance viennent d'une école, pas d'un employeur`}
      />
    </div>
  );
}
