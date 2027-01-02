import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

const PUBLIC_ALLOW = [
  "/",
  "/llms.txt",
  "/llms-full.txt",
  "/a-propos",
  "/offres",
  "/alternance",
  "/stage",
  "/entreprises",
  "/barometre-alternance-stage",
  "/etudes",
  "/guides",
  "/outils",
  "/legal",
  "/inscription",
];
const PRIVATE_DISALLOW = [
  "/api/",
  "/admin/",
  "/swipe",
  "/favoris",
  "/boite",
  "/mes-candidatures",
  "/parrainage",
  "/profil",
  "/cv",
  "/onboarding",
  "/auth/",
  "/candidature/",
  // Variantes contextuelles de l'inscription (?type=…&ville=…, liens des
  // pages métier / ville) : même page que /inscription, à ne pas explorer
  // une par une. /inscription seule reste autorisée (règle plus longue =
  // prioritaire pour les URL avec paramètres).
  "/inscription?",
];

// Agents connus des moteurs "réponse" / IA (ChatGPT, Perplexity, Claude,
// Google AI Overviews...) : listés explicitement plutôt que de compter
// uniquement sur le groupe "*" générique, pour lever toute ambiguïté sur le
// fait qu'ils sont les bienvenus sur le même contenu public que Google —
// c'est ce contenu (offres, page d'accueil, pages légales) qu'on veut voir
// cité par les assistants IA.
const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "Claude-Web",
  "anthropic-ai",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot",
  "Applebot-Extended",
  // Meta AI, page ouverte à la demande d'une personne (WhatsApp, Instagram, Messenger)
  "Meta-ExternalFetcher",
  "MistralAI-User",
  "DuckAssistBot",
  "cohere-ai",
  "CCBot",
];

// Robots qui n'amènent personne et font recalculer les fiches d'offres, ce qui
// se paie (2/1/2027, demande de Nathan) : plus accès aux fiches
// (/offres/titre-…-id), le reste du site public leur reste ouvert. Google, Bing
// et ChatGPT ne sont pas concernés. « $ » = adresse exacte : sans lui,
// « /offres/alternance » ouvrirait aussi les fiches dont le titre commence par
// « alternance ».
const NO_OFFER_PAGES = [
  "ExaSearchBot",
  "meta-webindexer",
  "meta-externalagent",
  "MJ12bot",
  "SemrushBot",
  "SERankingBacklinksBot",
  "PetalBot",
  "YandexBot",
  "Baiduspider",
  "ShapBot",
  "Bytespider",
  "Amazonbot",
  "ElevenlabsCrawler",
  "KeenableBot",
];
const OFFER_LISTS = [
  "/offres$",
  "/offres/alternance$",
  "/offres/stage$",
  "/offres/cdi$",
  "/offres/cdi/",
  "/offres/cdd$",
  "/offres/cdd/",
  "/offres/ville/",
  "/offres/secteur/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: PUBLIC_ALLOW, disallow: PRIVATE_DISALLOW },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: PUBLIC_ALLOW,
        disallow: PRIVATE_DISALLOW,
      })),
      {
        userAgent: NO_OFFER_PAGES,
        allow: [...PUBLIC_ALLOW.filter((path) => path !== "/offres"), ...OFFER_LISTS],
        disallow: [...PRIVATE_DISALLOW, "/offres/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
