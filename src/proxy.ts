import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { logVisit as logVisitImpl } from "@/lib/analytics/logVisit";
import { linkedinCampaign, normalizeUtmSource, sourceFromReferrer } from "@/lib/analytics/referrerSource";
import { logAffiliateClick as logAffiliateClickImpl } from "@/lib/affiliates/logAffiliateClick";
import { offerIdFromPath, PINNED_OFFER_COOKIE, PINNED_OFFER_MAX_AGE } from "@/lib/offers/pinnedOffer";
import { AB_ENTRY_COOKIE, abEntryApplies, isAbEntryVariant } from "@/lib/ab/entry";
import { AB_LP_ACTIVE, AB_LP_COOKIE, isAbLpVariant, LANDING_B_PATH, type AbLpVariant } from "@/lib/ab/landing";

const VISITOR_COOKIE = "sid";
const VISITOR_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 an

const AFFILIATE_COOKIE = "aff_code";
const AFFILIATE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 jours -- fenêtre d'attribution

const UTM_SOURCE_COOKIE = "utm_source";
const LANDING_COOKIE = "landing";
const UTM_COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // même fenêtre d'attribution que aff_code

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const response = await updateSession(request);

  // Bandeau cookies (16/12) : « Refuser » = aucun cookie de mesure (id visiteur
  // « sid ») et aucune visite ou clic d'affiliation noté. La session de
  // connexion (strictement nécessaire) n'est pas concernée.
  const measurementRefused = request.cookies.get("cc")?.value === "no";
  const logVisit: typeof logVisitImpl = measurementRefused ? async () => {} : logVisitImpl;
  const logAffiliateClick: typeof logAffiliateClickImpl = measurementRefused ? async () => {} : logAffiliateClickImpl;

  // newsaas-seven.vercel.app (et les URLs de preview) servent exactement le
  // même site que www.stageio.fr, en 200, sans redirection : sans ce header,
  // Google peut indexer ces doublons. Limité à *.vercel.app volontairement --
  // jamais de condition sur le domaine principal, qu'une variable d'env mal
  // réglée ne doit pas pouvoir désindexer.
  if ((request.headers.get("host") ?? "").endsWith(".vercel.app")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  // Id visiteur anonyme stable (cookie) : sert uniquement à compter des
  // visiteurs distincts pour le dashboard admin (voir logVisit) -- posé ici
  // même sur une réponse de redirection, sinon un visiteur jamais connecté
  // qui atterrit sur une page protégée et se fait rediriger vers /login ne
  // recevrait jamais son cookie.
  let visitorId = request.cookies.get(VISITOR_COOKIE)?.value;
  if (!visitorId) {
    visitorId = crypto.randomUUID();
    if (!measurementRefused) response.cookies.set(VISITOR_COOKIE, visitorId, {
      maxAge: VISITOR_COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  }

  // UTM (?utm_source=tiktok&utm_medium=...&utm_campaign=...) : posé par les
  // pubs, jamais par nos propres liens internes -- seul le premier
  // atterrissage les porte dans l'URL, donc on les persiste en cookie (même
  // fenêtre que aff_code) pour qu'ils survivent jusqu'à l'inscription même
  // si la personne navigue plusieurs pages avant de créer un compte. Sans
  // ça, aucun moyen de savoir combien des visites d'une campagne donnée se
  // convertissent réellement (voir Nathan, 27/09 : 106 clics TikTok
  // rapportés vs 6 inscriptions, sans donnée pour départager clics
  // non-qualifiés / abandon avant inscription / bug technique).
  // ?a=compte (SOP 17, 17/10) : un lien court par compte de diffusion
  // (stageio.fr/?a=ines), même effet qu'un utm_source. Pilotage seulement,
  // jamais rémunération -- les affiliés rémunérés gardent ?aff=.
  // ?li=campagne (6/11) : liens des posts LinkedIn, voir linkedinCampaign.
  const liCampaign = request.nextUrl.searchParams.get("utm_source") ? null : linkedinCampaign(request.nextUrl.searchParams.get("li"));
  const rawUtmSource =
    request.nextUrl.searchParams.get("utm_source") ??
    (liCampaign ? "linkedin" : null) ??
    request.nextUrl.searchParams.get("a")?.trim().toLowerCase().slice(0, 60) ??
    null;
  const utmParam = rawUtmSource ? normalizeUtmSource(rawUtmSource) : null;
  const utmSourceParam = utmParam?.source ?? null;
  // Pas d'utm_source : on déduit la source du site d'origine (Google, Bing,
  // ChatGPT, TikTok...), pour que le trafic du référencement apparaisse enfin
  // dans le tableau "par source" du dashboard (voir referrerSource.ts).
  const organic = utmSourceParam ? null : sourceFromReferrer(request.headers.get("referer"));
  const utmSource = utmSourceParam ?? organic?.source ?? null;
  const utmMedium =
    request.nextUrl.searchParams.get("utm_medium") ?? (liCampaign ? "social" : null) ?? utmParam?.medium ?? organic?.medium ?? null;
  const utmCampaign = request.nextUrl.searchParams.get("utm_campaign") ?? liCampaign;
  // Un vrai paramètre utm (pub, lien partagé) écrase toujours le cookie ;
  // une source déduite du referer ne le pose que s'il n'y en a pas déjà un
  // (ne jamais effacer l'attribution d'une pub par une visite Google suivante).
  if (utmSourceParam || (organic && !request.cookies.get(UTM_SOURCE_COOKIE))) {
    response.cookies.set(UTM_SOURCE_COOKIE, utmSource!, {
      maxAge: UTM_COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  }

  // Seules les ouvertures de page comptent comme visite. Next précharge en
  // arrière-plan les liens visibles à l'écran (un hub de 150 liens = des
  // dizaines de requêtes), et retire ses propres en-têtes de préchargement
  // avant d'appeler ce proxy (FLIGHT_HEADERS) : on s'appuie donc sur
  // l'en-tête du navigateur, « document » pour une page ouverte, « empty »
  // pour les fetch du routeur (préchargements et navigations internes).
  // Visiteurs distincts et sources inchangés (toute visite commence par une
  // ouverture de page) ; sans en-tête (vieux navigateur), on compte.
  const fetchDest = request.headers.get("sec-fetch-dest");
  const isPageLoad = fetchDest === null || fetchDest === "document";

  // Test A/B d'entrée (18/11, voir lib/ab/entry.ts) : groupe tiré une fois,
  // lisible par le navigateur (le clic redirige côté client). Chaque tirage
  // est noté dans site_visits (campagne ab-entry-<groupe>) : c'est le
  // dénominateur du test (visiteurs par groupe).
  if (isPageLoad && !request.cookies.get(AB_ENTRY_COOKIE) && abEntryApplies(request.nextUrl.pathname)) {
    const forced = process.env.AB_ENTRY_WINNER;
    const variant = isAbEntryVariant(forced) ? forced : Math.random() < 0.5 ? "lp" : "inscription";
    response.cookies.set(AB_ENTRY_COOKIE, variant, { maxAge: 30 * 86_400, sameSite: "lax", path: "/" });
    if (!isAbEntryVariant(forced)) {
      event.waitUntil(logVisit(visitorId, request.nextUrl.pathname, request.headers.get("user-agent"), { source: utmSource, medium: utmMedium, campaign: `ab-entry-${variant}` }));
    }
  }

  // Test A/B de la page d'accueil (19/11, voir lib/ab/landing.ts) : groupe
  // tiré à la première ouverture de « / », noté dans site_visits.
  let lpVariant: AbLpVariant | null = null;
  if (AB_LP_ACTIVE && request.nextUrl.pathname === "/") {
    const forcedLp = process.env.AB_LP_WINNER;
    const existing = request.cookies.get(AB_LP_COOKIE)?.value;
    if (isAbLpVariant(forcedLp)) lpVariant = forcedLp;
    else if (isAbLpVariant(existing)) lpVariant = existing;
    else if (isPageLoad) {
      lpVariant = Math.random() < 0.5 ? "a" : "b";
      response.cookies.set(AB_LP_COOKIE, lpVariant, { maxAge: 30 * 86_400, sameSite: "lax", path: "/" });
      event.waitUntil(logVisit(visitorId, "/", request.headers.get("user-agent"), { source: utmSource, medium: utmMedium, campaign: `ab-lp-${lpVariant}` }));
    }
  }

  // Première page ouverte sur le site (18/11) : recopiée sur le profil à
  // l'inscription (voir onboarding/page.tsx) pour savoir quelles pages font
  // s'inscrire. Posée une seule fois, jamais écrasée.
  if (isPageLoad && !request.cookies.get(LANDING_COOKIE) && !/^\/(admin|api|auth|onboarding|createurs)/.test(request.nextUrl.pathname)) {
    const landingPath = request.nextUrl.pathname === "/" && lpVariant === "b" ? "/?lp=b" : request.nextUrl.pathname;
    response.cookies.set(LANDING_COOKIE, landingPath.slice(0, 200), { maxAge: UTM_COOKIE_MAX_AGE, httpOnly: true, sameSite: "lax", path: "/" });
  }

  // Fiche d'offre ouverte (lien LinkedIn, Google, email…) : notée pour la
  // remettre en première carte du paquet après l'inscription (voir
  // lib/offers/pinnedOffer.ts). Ouvertures de page seulement : les
  // préchargements des listes d'offres ne doivent rien noter.
  const viewedOfferId = isPageLoad ? offerIdFromPath(request.nextUrl.pathname) : null;
  if (viewedOfferId) {
    response.cookies.set(PINNED_OFFER_COOKIE, viewedOfferId, {
      maxAge: PINNED_OFFER_MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  }
  // Depuis le 25/10, seuls les clics venus d'un e-mail ou d'une campagne
  // (utm_campaign, utm_source=email) sont notés : l'admin ne compte plus que
  // les inscrits, et ces clics sont les seules visites encore lues (stats
  // des e-mails). Avant : une ligne par page ouverte, la base saturait.
  const isCampaignClick = utmCampaign !== null || utmSourceParam === "email";

  // waitUntil (proxy tourne sur le runtime Node.js depuis Next 16) : la
  // navigation réelle ne doit jamais attendre ce log analytics, ni échouer
  // à cause de lui.
  if (isPageLoad && isCampaignClick) {
    event.waitUntil(
      logVisit(visitorId, request.nextUrl.pathname, request.headers.get("user-agent"), {
        source: utmSource,
        medium: utmMedium,
        campaign: utmCampaign,
      }),
    );
  }

  // Clic sur un lien d'affiliation (?aff=CODE) -- avant même l'inscription,
  // donc capturé ici plutôt que côté formulaire : fonctionne même si la
  // personne quitte sans jamais s'inscrire, ce qui est justement ce qu'un
  // affilié veut pouvoir mesurer (clics vs inscriptions réelles).
  const affCode = request.nextUrl.searchParams.get("aff");
  if (affCode) {
    event.waitUntil(
      logAffiliateClick(visitorId, affCode, request.headers.get("user-agent")),
    );
    // Le lien affilié pointe sur la home (pas directement /inscription), pour
    // que le trafic froid voie l'argumentaire avant de se retrouver sur un
    // formulaire -- ce cookie fait persister le code jusqu'à l'inscription,
    // quel que soit le chemin de clic emprunté ensuite sur la landing page.
    response.cookies.set(AFFILIATE_COOKIE, affCode, {
      maxAge: AFFILIATE_COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
  }

  // Groupe « b » : la page façon Wapply, à la même adresse « / ».
  if (lpVariant === "b" && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = LANDING_B_PATH;
    const rewritten = NextResponse.rewrite(url, { headers: response.headers });
    for (const c of response.cookies.getAll()) rewritten.cookies.set(c);
    return rewritten;
  }

  return response;
}

export const config = {
  matcher: [
    // opengraph-image : images d'aperçu générées (voir src/lib/seo/ogImage.tsx),
    // demandées par les robots de WhatsApp / LinkedIn, jamais des visites.
    "/((?!api/|_next/static|_next/image|favicon.ico|.*opengraph-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4)$).*)",
  ],
};
