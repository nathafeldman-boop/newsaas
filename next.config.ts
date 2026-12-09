import type { NextConfig } from "next";

// Adresses courtes à lire dans les vidéos et posts (7/11) : TikTok n'accepte
// pas de lien cliquable sur un compte récent, on affiche « stageio.fr/tiktok ».
// La redirection ajoute les utm (avant le proxy, qui note la visite et pose le
// cookie de source) : chaque visite et inscription est attribuée au réseau.
const SHORT_LINKS: { source: string; network: string }[] = [
  { source: "/tiktok", network: "tiktok" },
  { source: "/fb", network: "facebook" },
  { source: "/insta", network: "instagram" },
];

// 9/12 (Nathan, audit SEO) : les pages paginées (?page=N) et l'inscription
// ressortaient dans Google. Hors index, mais liens suivis (follow) pour que
// Google continue de découvrir les offres listées.
const NOINDEX_FOLLOW = [{ key: "X-Robots-Tag", value: "noindex, follow" }];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/:path*", has: [{ type: "query", key: "page" }], headers: NOINDEX_FOLLOW },
      { source: "/inscription", headers: NOINDEX_FOLLOW },
    ];
  },
  async redirects() {
    return [
      ...SHORT_LINKS.map(({ source, network }) => ({
        source,
        destination: `/offres/alternance?utm_source=${network}&utm_medium=social&utm_campaign=${network}-lien-court`,
        permanent: false,
      })),
      // Guides fusionnés dans les pages nationales (voir GUIDE_HUBS, guidesData.ts).
      { source: "/guides/stage-de-3e", destination: "/stage-de-3e", permanent: true },
      { source: "/guides/stage-de-seconde", destination: "/stage-de-seconde", permanent: true },
    ];
  },
};

export default nextConfig;
