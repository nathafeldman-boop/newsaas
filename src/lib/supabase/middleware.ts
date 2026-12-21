import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { fetchWithTimeout } from "@/lib/supabase/fetchWithTimeout";
import type { Database } from "@/types/database";

// Seules ces routes exigent un compte : un visiteur anonyme y est renvoyé
// vers /login. Tout le reste passe (pages publiques, robots.txt, sitemaps,
// /admin qui gère son propre accès par code -- voir lib/admin/accessCode.ts)
// -- y compris les URLs qui n'existent pas, qui doivent recevoir un vrai 404
// de Next. Avant le 06/10, la logique était inversée (liste blanche des
// pages publiques) : toute URL inconnue ou supprimée répondait par une
// redirection vers /login, que Google traite comme un "soft 404".
// ⚠️ Toute nouvelle page réservée aux membres (dossier src/app/(app)/ ou
// /onboarding) DOIT être ajoutée ici.
const PROTECTED_PATHS = [
  "/dashboard",
  "/swipe",
  "/favoris",
  "/mes-candidatures",
  "/candidature",
  "/cv",
  "/profil",
  "/parrainage",
  "/premium",
  "/affilies",
  "/onboarding",
];
// /accord-parental (18/11) : ouvert au parent d'un élève, sans compte.
// /paiement, /paiement-recu (21/12) : un compte connecté à l'onboarding pas fini
// qui clique sur une offre d'un email doit arriver au paiement, pas à l'onboarding.
const ONBOARDING_EXEMPT_PATHS = ["/onboarding", "/auth", "/admin", "/accord-parental", "/createurs", "/paiement", "/paiement-recu"];

function matchesPath(pathname: string, paths: string[]) {
  return paths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

export async function updateSession(request: NextRequest) {
  // Propagée aux Server Components via `headers()` : le layout partagé de
  // (app) en a besoin pour savoir sur quelle page il tourne (évite une
  // boucle de redirection paywall sur /premium lui-même).
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  const requestInit = { request: { headers: requestHeaders } };

  let supabaseResponse = NextResponse.next(requestInit);

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // Sans délai, une base Supabase qui ne répond plus bloquait CHAQUE
      // page d'un visiteur connecté (vérification de session), y compris
      // les guides, jusqu'à l'abandon de la connexion (09/10). Au-delà de
      // 5 s, la session est considérée absente : page publique affichée,
      // page de compte renvoyée vers /login.
      global: { fetch: fetchWithTimeout(5_000) },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next(requestInit);
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  // Lien de paiement signé d'un email (6/11, lib/premium/goLink.ts) : la
  // route vérifie la signature et renvoie elle-même vers /login sinon.
  const signedPaymentLink = pathname === "/premium/go" && request.nextUrl.searchParams.has("s");

  if (!user) {
    if (!matchesPath(pathname, PROTECTED_PATHS) || signedPaymentLink) {
      return supabaseResponse;
    }
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    // Retour exact après connexion, paramètres compris : les liens de
    // paiement des emails (/premium/go?plan=…) doivent garder leur formule.
    redirectUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(redirectUrl);
  }

  // Utilisateur connecté mais onboarding pas terminé -> on le redirige, sauf
  // sur les pages déjà exemptées (onboarding lui-même, callbacks auth).
  if (!signedPaymentLink && !matchesPath(pathname, ONBOARDING_EXEMPT_PATHS)) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("onboarding_completed")
      .eq("id", user.id)
      .single();

    // Ce middleware tourne sur CHAQUE navigation authentifiée : `profile`
    // vaut `null` aussi bien sur un vrai profil pas encore créé QUE sur un
    // pépin transitoire de requête (DB lente/indisponible un instant), et
    // les deux étaient jusqu'ici indiscernables (erreur jamais loggée). On
    // garde volontairement le fail-open (laisser passer plutôt que
    // rediriger) : un fail-closed sur un blip transitoire renverrait TOUS
    // les utilisateurs connectés vers /onboarding à chaque navigation
    // pendant l'incident -- y compris ceux dont l'onboarding est déjà
    // terminé depuis longtemps -- un rayon d'impact bien pire qu'un onboarding
    // non terminé qui reste temporairement joignable. Le log rend au moins
    // le problème diagnosticable au lieu de disparaître silencieusement.
    if (profileError) {
      console.error("updateSession: profile fetch failed", profileError, { userId: user.id, pathname });
    }

    if (profile && !profile.onboarding_completed) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/onboarding";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return supabaseResponse;
}
