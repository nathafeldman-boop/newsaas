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
  // Meta AI (WhatsApp, Instagram, Messenger)
  "Meta-ExternalAgent",
  "Meta-ExternalFetcher",
  "MistralAI-User",
  "DuckAssistBot",
  "Amazonbot",
  "cohere-ai",
  "CCBot",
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
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
