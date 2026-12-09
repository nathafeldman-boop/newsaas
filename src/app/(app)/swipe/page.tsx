import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SwipeDeck } from "@/components/swipe/SwipeDeck";
import { SearchCompletedCard } from "@/components/swipe/SearchCompletedCard";
import {
  computeMatchScore,
  computeMatchReasons,
  computeCvMatchBonus,
  geoMatch,
  localCitiesFor,
  matchesTargetJob,
  profileDepartement,
} from "@/lib/matching/score";
import { dedupeOffers, deckUsesNearOnly, diversifyByCompany, fitsSubscriber, preferTargetJobs, subscriberOrder, targetJobTitlePatterns } from "@/lib/matching/deck";
import { lookupCommuneDepartement, overseasMismatch, parseProfileLocation, type ProfileLocation } from "@/lib/matching/profileLocation";
import { isPassReason, learnFromPassReasons, passReasonsSinceIso, type OfferTags, type PassReasonEvent } from "@/lib/matching/passReasons";
import { classifyFormations, classifyMetier } from "@/lib/seo/metiers";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildLearnedAffinity, type SwipeHistoryEntry } from "@/lib/matching/learning";
import { isPremium, isAutoTier } from "@/lib/subscription/isPremium";
import { refreshStaleSubscription } from "@/lib/stripe/refreshStaleSubscription";
import { computeApplicationStreak } from "@/lib/engagement/applicationStreak";
import { deckContractTypes, fetchActiveOffers } from "@/lib/offers/fetchActiveOffers";
import { hotSinceIso, orderFreshFirst } from "@/lib/offers/freshness";
import { knownProfileSectors } from "@/lib/offers/sectors";
import { isSchoolAd, isSchoolOrJobBoard } from "@/lib/seo/schools";
import { normalizeTitle } from "@/lib/seo/metiers";
import { normalizePhone, splitFullName } from "@/lib/laBonneAlternance/applicant";
import { isAutoOfferAvailable } from "@/lib/subscription/autoAvailability";
import { REGION_BONUS, regionDepartementLabels, regionName, sameRegionElsewhere, SPARSE_LOCAL_POOL } from "@/lib/matching/region";
import { pinFirst, pinnedOfferId, PINNED_OFFER_COOKIE } from "@/lib/offers/pinnedOffer";
import type { Offer } from "@/types/database";
import { SchoolSwipe } from "@/components/schoolStage/SchoolSwipe";

export default async function SwipePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/swipe");

  const { data: rawProfile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();
  const profile = rawProfile ? await refreshStaleSubscription(rawProfile) : rawProfile;

  // Recherche clôturée ("j'ai trouvé mon alternance", voir
  // RETENTION_AUDIT.md section 17E) : on ne considère jamais ça comme un
  // échec produit -- état de félicitations avec une sortie simple pour
  // reprendre la recherche, plutôt que de forcer un compte inactif à revoir
  // un deck qui ne l'intéresse plus.
  if (profile?.search_completed_at) {
    return (
      <div className="flex flex-1 flex-col items-center">
        <SearchCompletedCard reason={profile.search_completed_reason} />
      </div>
    );
  }

  const [{ data: swiped }, { data: applications }, { data: passReasonRows }] = await Promise.all([
    supabase
      .from("swipes")
      .select("offer_id, direction, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("applications").select("offer_id, applied_at").eq("user_id", user.id),
    // Raisons « Pas pour moi » des 30 derniers jours (25/10). Lecture par le
    // serveur : les étudiants n'ont que le droit d'écrire leurs événements.
    createAdminClient()
      .from("user_events")
      .select("metadata")
      .eq("user_id", user.id)
      .eq("event_type", "pass_reason")
      .gte("created_at", passReasonsSinceIso())
      .order("created_at", { ascending: false })
      .limit(200)
      .then((r) => r, () => ({ data: null })),
  ]);
  const passLearning = learnFromPassReasons(
    (passReasonRows ?? []).flatMap((row) => {
      const m = row.metadata as Record<string, unknown> | null;
      if (!m || !isPassReason(m.reason)) return [];
      const event: PassReasonEvent = {
        reason: m.reason,
        metier: typeof m.metier === "string" ? m.metier : null,
        contract: m.contract === "stage" || m.contract === "alternance" ? m.contract : null,
        formations: Array.isArray(m.formations) ? m.formations.filter((f): f is string => typeof f === "string") : [],
        near: m.near === true,
        targetJob: m.targetJob === true,
      };
      return [event];
    }),
  );

  const appliedOfferIds = new Set((applications ?? []).map((a) => a.offer_id));

  // Un "pass" n'exclut plus une offre pour toujours : sous le hard paywall,
  // la navigation est illimitée (voir RETENTION_AUDIT.md, 26/09), donc un
  // compte actif peut désormais parcourir tout le pool disponible en une
  // seule session -- avant, le quota hebdomadaire (3 swipes/semaine)
  // rationnait mécaniquement l'exposition et ce problème n'était jamais
  // visible. Un "pass" vieux de plus de RECYCLE_PASS_AFTER_DAYS peut donc
  // réapparaître (le catalogue tourne trop lentement, vu le volume prudent
  // d'ingestion quotidienne -- sync-adzuna/discover-offers -- pour se
  // permettre d'exclure définitivement chaque offre passée une fois).
  // "like" (= favori) et toute offre déjà candidatée restent, eux, exclus
  // pour toujours : les revoir dans le deck n'aurait aucun sens.
  const RECYCLE_PASS_AFTER_DAYS = 14;
  const recycleCutoff = new Date();
  recycleCutoff.setDate(recycleCutoff.getDate() - RECYCLE_PASS_AFTER_DAYS);
  const excludeIds = (swiped ?? [])
    .filter((s) => {
      if (s.direction === "like" || appliedOfferIds.has(s.offer_id)) return true;
      return new Date(s.created_at) >= recycleCutoff;
    })
    .map((s) => s.offer_id);

  // Série de jours consécutifs avec au moins une candidature réelle -- voir
  // src/lib/engagement/applicationStreak.ts. Affichée sur le deck pour
  // donner une vraie raison de revenir candidater chaque jour, pas juste
  // parcourir les offres.
  const applicationStreak = computeApplicationStreak(
    (applications ?? []).map((a) => a.applied_at),
  );

  // Apprend des vrais likes/passes/candidatures passés (pas seulement des
  // réponses figées de l'onboarding) : voir src/lib/matching/learning.ts.
  // Les offres déjà swipées ne sont jamais dans `offers` (exclues ci-dessous
  // pour ne pas les remontrer), donc il faut aller chercher leurs attributs
  // séparément pour reconstruire ce que le profil a réellement aimé/passé.
  let swipeHistory: SwipeHistoryEntry[] = [];
  if (excludeIds.length > 0) {
    const { data: swipedOffersData } = await supabase
      .from("offers")
      .select("id, sector, title, remote_policy")
      .in("id", excludeIds);
    const swipedOffersById = new Map((swipedOffersData ?? []).map((o) => [o.id, o]));

    swipeHistory = (swiped ?? []).flatMap((s) => {
      const offer = swipedOffersById.get(s.offer_id);
      if (!offer) return [];
      return [{
        direction: s.direction,
        applied: appliedOfferIds.has(s.offer_id),
        offer,
        swipedAt: s.created_at,
      }];
    });
  }
  const affinity = buildLearnedAffinity(swipeHistory);

  // Essai gratuit (28/09) : 3 swipes au TOTAL, jamais renouvelés -- donc un
  // vrai décompte à vie, pas "aujourd'hui" (l'ancien quota hebdo/journalier
  // a été explicitement abandonné). `swiped` est plafonné à 500 lignes
  // (voir la requête plus haut) : largement suffisant pour ce qui n'a besoin
  // que de comparer à FREE_SWIPE_LIMIT (3).
  // Le like offert du tuto (21/11) ne compte pas dans les 3 swipes gratuits : seulement les « passer ».
  const totalSwipesEver = (swiped ?? []).filter((s) => s.direction === "pass").length;
  // Premier passage sur le swipe (aucun swipe) : mini tuto like puis passer.
  const firstVisit = (swiped ?? []).length === 0;

  const premium = isPremium(profile);

  // Taille du deck réellement montré, une fois trié par pertinence. Remis à
  // 30 (revert du 8/09 -> 20, jamais concluant) : remise à l'identique de
  // l'état du 8/09 10h-12h à la demande explicite, en attendant une
  // décision produit plus posée plutôt qu'une nouvelle expérimentation.
  const DECK_SIZE = 30;

  // Élève de 3e, seconde, 1re ou bac pro (18/11) : son paquet ne contient que
  // les stages scolaires de sa classe près de chez lui (1élève1stage, puis
  // entreprises proches en candidature spontanée). Même swipe, mêmes favoris,
  // même paywall que les autres.
  // 9/12 : sans Premium, le swipe n'est ouvert que pour le tuto (voir layout) ;
  // pas de tuto possible ici, donc directement le paywall.
  if (profile?.school_stage && !premium) redirect("/premium?source=after_tuto");
  if (profile?.school_stage) {
    return <SchoolSwipe profile={profile} userId={user.id} excludeIds={excludeIds} premium={premium} totalSwipesEver={totalSwipesEver} applicationStreak={applicationStreak} />;
  }
  // Bassin de candidats scoré AVANT tri : doit couvrir tout le volume actif
  // réaliste, sinon le tri par score ne s'applique qu'aux offres les plus
  // récentes (ce qu'on récupérait avant) et les meilleurs matchs d'un
  // profil peuvent ne jamais apparaître s'ils ne sont pas parmi les toutes
  // dernières publiées.
  const CANDIDATE_POOL_SIZE = 600;

  // Hard paywall + essai gratuit de 3 swipes (28/09, voir FREE_SWIPE_LIMIT
  // dans SwipeDeck.tsx) : la récupération/le tri des offres ne dépend jamais
  // du statut Premium -- seul le nombre de swipes déjà consommés limite
  // l'INTERACTION côté SwipeDeck. Donc on récupère toujours les offres, qu'on
  // soit Premium ou pas.
  //
  // Pas de filtre dur par looking_for ici : le sélecteur Stage/Alternance/
  // Les deux dans SwipeDeck doit pouvoir montrer les deux types même si
  // l'utilisateur n'a coché qu'un seul lors de l'onboarding. La préférence
  // continue de peser sur le tri via computeMatchScore.
  //
  // Filtre dur par secteur : demandé explicitement à l'onboarding
  // (obligatoire depuis peu), donc on ne montre que les offres dans le(s)
  // secteur(s) choisi(s) plutôt que de le laisser peser juste sur le tri.
  // Les comptes créés avant que ce champ soit obligatoire (sectors vide)
  // ne sont pas filtrés, sinon leur deck se viderait d'un coup.
  // Secteurs saisis à la main (« + Autre ») ramenés à la liste connue, voir
  // knownProfileSectors : sinon le filtre ne trouvait aucune offre.
  const hardSectors = profile ? knownProfileSectors(profile.sectors) : [];
  // Types de contrat du paquet : CDI/CDD seulement pour qui les a cochés.
  const contractTypes = deckContractTypes(profile?.looking_for);

  // Abonné (31/10, avis « trop loin ») : département lu aussi dans
  // « Toul 54200 », « Ain 01 », « Île-de-France », ou retrouvé d'après les
  // offres de sa commune (« Melun » -> 77). Une région saisie compte comme
  // « mobile dans la région ». Le deck d'avant le paiement ne change pas.
  let subscriberLocation: ProfileLocation | null = null;
  if (premium && profile?.city) {
    subscriberLocation = parseProfileLocation(profile.city);
    if (!subscriberLocation.departement) {
      const departement = await lookupCommuneDepartement(supabase, profile.city).catch(() => null);
      subscriberLocation = { departement, regionWide: false };
    }
  }
  const geoProfile =
    profile && subscriberLocation
      ? {
          ...profile,
          departement: subscriberLocation.departement,
          mobility:
            subscriberLocation.regionWide && (!profile.mobility || profile.mobility === "Sur place uniquement")
              ? "Mobile dans la région"
              : profile.mobility,
        }
      : profile;
  const matchProfile = geoProfile ? { ...geoProfile, sectors: hardSectors } : geoProfile;

  // Offres de la ville du profil (et de son agglomération), cherchées EN
  // PLUS du bassin ci-dessus. Le bassin prend les 600 offres les mieux
  // notées du secteur dans toute la France : avec ~5 200 offres (jusqu'au
  // 07/10), ça couvrait presque tout le secteur. Depuis la synchro France
  // Travail par nature de contrat (nuit du 08 au 09/10), des milliers
  // d'offres d'alternance sont arrivées et ces 600 places partent aux plus
  // récentes, n'importe où : les offres de la ville de l'étudiant, celles
  // qui prennent +14 au score, pouvaient ne plus y être. Ses 3 cartes
  // gratuites tombaient alors ailleurs en France avec un match bas, juste
  // avant le paywall. Coïncide avec la baisse des paiements du 09 et du
  // 10/10 (cause probable, pas prouvée : voir SEO_ROADMAP.md).
  const LOCAL_POOL_SIZE = 400;
  // Ville (et agglomération) + tout son département (« 69 - » : libellé
  // France Travail et La bonne alternance), ou le département choisi à
  // l'onboarding : avant le 25/10, un département choisi n'avait AUCUNE
  // offre locale cherchée en plus, et une ville moyenne aucune commune
  // voisine.
  const profileDep = subscriberLocation ? subscriberLocation.departement : profileDepartement(profile?.city);
  const localCities = [...localCitiesFor(profile?.city), ...(profileDep ? [`${profileDep} -`] : [])];
  // Offres du métier visé près de chez lui, cherchées par intitulé et sans
  // filtre secteur (le secteur est deviné à l'import et peut se tromper) :
  // le bassin par secteur, trié par qualité, pouvait n'en contenir presque
  // aucune dans un secteur large (Commerce, Hôtellerie…).
  const JOB_POOL_SIZE = 250;
  const jobPatterns = profile ? targetJobTitlePatterns(profile.target_jobs) : [];
  // Offres publiées ces dernières 24 h, cherchées EN PLUS : elles partent
  // vite (24/10) et le bassin national, trié par qualité, peut les rater.
  const FRESH_POOL_SIZE = 150;
  // Abonnés : jamais d'annonces d'écoles (isSchoolAd, 31/10). Elles
  // prenaient jusqu'à 95 % des meilleures places du bassin national.
  const employersOnly = premium;
  const [nationalPool, localPool, freshPool, jobPool, jobPoolFar] = await Promise.all([
    fetchActiveOffers(supabase, { contractTypes, excludeIds, sectors: hardSectors, employersOnly, limit: CANDIDATE_POOL_SIZE }),
    localCities.length > 0
      ? fetchActiveOffers(supabase, { contractTypes,
          excludeIds,
          sectors: hardSectors,
          locations: localCities,
          employersOnly,
          limit: LOCAL_POOL_SIZE,
        }).catch((error) => {
          // Jamais bloquant : sans ces offres, le deck reste celui d'avant.
          console.error("SwipePage: offres de la ville en échec", error);
          return [];
        })
      : Promise.resolve([]),
    fetchActiveOffers(supabase, { contractTypes,
      excludeIds,
      sectors: hardSectors,
      publishedAfter: hotSinceIso(),
      employersOnly,
      limit: FRESH_POOL_SIZE,
    }).catch((error) => {
      console.error("SwipePage: offres fraîches en échec", error);
      return [];
    }),
    jobPatterns.length > 0
      ? fetchActiveOffers(supabase, { contractTypes,
          excludeIds,
          titles: jobPatterns,
          locations: localCities.length > 0 ? localCities : undefined,
          employersOnly,
          limit: JOB_POOL_SIZE,
        }).catch((error) => {
          console.error("SwipePage: offres du métier visé en échec", error);
          return [];
        })
      : Promise.resolve([]),
    // Abonné : son métier partout en France aussi (31/10). À court d'offres
    // de son métier près de chez lui, mieux vaut le bon métier plus loin
    // qu'un autre métier (voir subscriberOrder).
    premium && jobPatterns.length > 0 && localCities.length > 0
      ? fetchActiveOffers(supabase, { contractTypes, excludeIds, titles: jobPatterns, employersOnly, limit: 150 }).catch((error) => {
          console.error("SwipePage: offres du métier visé (France) en échec", error);
          return [];
        })
      : Promise.resolve([]),
  ]);
  // Abonné dans un département où il y a peu d'offres (30/10, « pas assez
  // d'offres dans les Vosges ») : les offres des autres départements de sa
  // région, classées avant le reste de la France (voir lib/matching/region).
  // Abonnés seulement : le deck d'avant le paiement ne change pas.
  const sparseRegion =
    premium && (localPool.length < SPARSE_LOCAL_POOL || subscriberLocation?.regionWide) ? regionDepartementLabels(profileDep) : [];
  const regionPool =
    sparseRegion.length > 0
      ? await fetchActiveOffers(supabase, { contractTypes, excludeIds, sectors: hardSectors, locations: sparseRegion, employersOnly, limit: 300 }).catch((error) => {
          console.error("SwipePage: offres de la région en échec", error);
          return [];
        })
      : [];
  const pooledIds = new Set<string>();
  const pooled = [...nationalPool, ...localPool, ...freshPool, ...jobPool, ...jobPoolFar, ...regionPool].filter((o) => {
    if (pooledIds.has(o.id)) return false;
    pooledIds.add(o.id);
    return true;
  });

  // Annonces d'écoles et d'organismes de formation (« Iscod Alternance »,
  // CFA...) et de sites d'emploi : ce sont des pubs pour un cursus, pas des
  // postes -- environ une nouvelle offre sur six début octobre, et une
  // source directe des avis « pas assez d'offres pertinentes » (14/10).
  // Gardées seulement en dernier recours, si sans elles il ne reste presque
  // rien à montrer.
  // France Travail republie aussi ces annonces sans le nom de l'école
  // (« Entreprise non communiquée ») et avec le même intitulé, au « (F/H) »
  // près : on écarte ces jumelles quand l'annonce d'école est dans le lot.
  const schoolTitleKey = (title: string) =>
    normalizeTitle(title).replace(/\((h\/f|f\/h)\)|\b(h\/f|f\/h)\b/g, "").replace(/\s+/g, " ").trim();
  // Abonné : détection plus large (nom de l'annonceur et ce que dit
  // l'annonce, voir isSchoolAd) et plus de dernier recours : un paquet plus
  // court de vraies offres plutôt que des pubs d'écoles (31/10).
  const isSchoolish = (o: Offer) => (premium ? isSchoolAd(o) : isSchoolOrJobBoard(o.company));
  const schoolTitles = new Set(pooled.filter(isSchoolish).map((o) => schoolTitleKey(o.title)));
  const employers = pooled.filter(
    (o) =>
      !isSchoolish(o) &&
      !(/non communiqu/i.test(o.company) && schoolTitles.has(schoolTitleKey(o.title))),
  );
  let offers = premium || employers.length >= 10 ? employers : pooled;

  // Un seul type coché à l'onboarding (« alternance ») : l'autre ne sort plus
  // (25/10). Gardé seulement s'il ne resterait presque rien sans lui.
  if (profile && profile.looking_for.length === 1) {
    const wanted = offers.filter((o) => o.contract_type === profile.looking_for[0]);
    if (wanted.length >= 10) offers = wanted;
  }

  // Filet de sécurité : si le filtre secteur ne renvoie rien (secteur trop
  // niche, catalogue encore mince dessus...), on se retrouvait avec un deck
  // vide -- donc directement sur l'écran "Plus d'offres" sans avoir pu
  // parcourir une seule carte. On retente sans le filtre secteur plutôt que
  // de bloquer sur un filtre qu'on a nous-même ajouté.
  if (offers.length === 0 && hardSectors.length > 0) {
    offers = await fetchActiveOffers(supabase, { contractTypes, excludeIds, employersOnly, limit: CANDIDATE_POOL_SIZE });
  }

  // Offre ouverte avant l'inscription (fiche publique : post LinkedIn,
  // Google…, voir lib/offers/pinnedOffer.ts) : première carte du paquet,
  // si elle est en ligne et ni likée, ni passée récemment, ni envoyée.
  // Hors des filtres du paquet : c'est celle que la personne a choisie.
  const pinnedId = pinnedOfferId((await cookies()).get(PINNED_OFFER_COOKIE)?.value);
  const pinned: Offer | null =
    pinnedId && !excludeIds.includes(pinnedId) && !appliedOfferIds.has(pinnedId)
      ? (offers.find((o) => o.id === pinnedId) ??
        (await supabase
          .from("offers")
          .select("*")
          .eq("id", pinnedId)
          .eq("is_active", true)
          .maybeSingle()
          .then(({ data }) => data, () => null)))
      : null;
  const scoredOffers = pinned && !offers.some((o) => o.id === pinned.id) ? [...offers, pinned] : offers;

  // Score de base (réponses onboarding) + bonus appris de l'historique réel
  // de swipes/candidatures (voir src/lib/matching/learning.ts) -- ce dernier
  // reste à 0 pour un profil qui n'a encore rien swipé, donc n'affecte
  // jamais un tout nouveau compte.
  const scores: Record<string, number> = {};
  // Ce que l'écran a besoin de savoir de chaque carte pour « Pas pour moi »
  // (proche ou non, métier, diplôme, contrat) : mêmes règles qu'ici.
  const tags: Record<string, OfferTags> = {};
  if (profile) {
    for (const offer of scoredOffers) {
      const geoPoints = geoMatch(geoProfile!, offer).points;
      tags[offer.id] = {
        near: offer.remote_policy === "remote" || geoPoints >= 8,
        local: offer.remote_policy === "remote" || geoPoints >= 10,
        targetJob: profile.target_jobs.length > 0 && matchesTargetJob(profile, offer),
        metier: classifyMetier(offer.title)?.slug ?? null,
        formations: classifyFormations(offer.title).map((f) => f.slug),
        contract: offer.contract_type,
      };
    }
  }
  if (profile) {
    // Bonus supplémentaire réservé aux Premium : va chercher dans le texte
    // réel du CV (profiles.cv_text, mis en cache à l'upload -- voir
    // src/app/(app)/cv/actions.ts) des recoupements avec l'offre, au-delà
    // des champs figés de l'onboarding. Reste à 0 pour un compte gratuit ou
    // sans CV exploitable, donc sans effet sur le deck des non-abonnés.
    const cvText = premium ? (profile.cv_text ?? null) : null;
    for (const offer of scoredOffers) {
      const base = computeMatchScore(matchProfile!, offer);
      const learnedBonus =
        affinity.sectorBonus(offer.sector) +
        affinity.remoteBonus(offer.remote_policy) +
        affinity.keywordBonus(offer.title);
      const cvBonus = computeCvMatchBonus(cvText, offer);
      const passPenalty = passLearning.penalty(tags[offer.id], tags[offer.id].targetJob);
      const regionBonus = sparseRegion.length > 0 && geoMatch(geoProfile!, offer).points < 0 && sameRegionElsewhere(profileDep, offer.location) ? REGION_BONUS : 0;
      scores[offer.id] = Math.max(30, Math.min(99, Math.round(base + learnedBonus + cvBonus + passPenalty + regionBonus)));
    }
  }

  const rankedOffers = profile
    ? [...offers].sort((a, b) => (scores[b.id] ?? 0) - (scores[a.id] ?? 0))
    : offers;

  // Proche au sens de SA mobilité : voir « C'est trop loin » plus bas.
  const isNearForUser = (o: Offer) =>
    !geoProfile ||
    o.remote_policy === "remote" ||
    geoMatch(geoProfile, o).points >= 0 ||
    (sparseRegion.length > 0 && !!sameRegionElsewhere(profileDep, o.location));
  const fitTags = (o: Offer) => ({ targetJob: tags[o.id]?.targetJob ?? false, near: isNearForUser(o) });

  // Abonné (31/10, raisons « pas mon métier » et « trop loin ») : pas
  // d'offres d'outre-mer s'il vit en métropole, et un autre métier
  // seulement s'il est de son secteur et proche (fitsSubscriber). Le deck
  // d'avant le paiement ne change pas.
  const candidateOffers =
    premium && profile
      ? rankedOffers.filter(
          (o) =>
            !overseasMismatch(profileDep, o.location) &&
            fitsSubscriber(o, fitTags(o), { hasTargetJobs: profile.target_jobs.length > 0, sectors: hardSectors }),
        )
      : rankedOffers;

  // Un profil qui a renseigné des préférences (secteur, métier visé ou
  // compétences) attend des offres qui matchent réellement au moins un de
  // ces critères. Sans ce filtre, dès que peu d'offres pertinentes
  // existaient dans le pool, le deck se remplissait quand même jusqu'à
  // DECK_SIZE avec du remplissage hors-sujet (le score de base à 40 suffit
  // à faire apparaître n'importe quelle offre) — d'où par exemple un CAP
  // pâtisserie proposé à quelqu'un qui vise la finance. Mieux vaut montrer
  // un deck plus court (ou vide, déjà géré par SwipeDeck) que hors-sujet.
  const hasPreferences =
    !!profile &&
    (profile.sectors.length > 0 ||
      profile.target_jobs.length > 0 ||
      profile.skills.length > 0 ||
      !!profile.city);

  // Le seuil monte une fois qu'on a assez d'historique pour lui faire
  // confiance : "trop de swipes, pas assez de candidatures" -- un deck qui
  // reste en permanence rempli à ras le score de base (40) laisse passer du
  // remplissage correct-mais-pas-motivant. Passé un peu d'historique réel,
  // on ne montre plus que ce qui ressort vraiment (déclenché à 8 swipes).
  //
  // Le seuil "à froid" pour les comptes GRATUITS reste à 40, sans y
  // retoucher : il était brièvement passé à 48 le 8 septembre pour TOUS les
  // comptes, dans l'idée de filtrer plus fort dès la toute première carte
  // -- revenu à 40 par précaution le lendemain : chute des paiements
  // observée précisément sur la première cohorte d'inscrits (donc
  // gratuits) entièrement passée par ce seuil plus strict, corrélation
  // temporelle trop nette pour l'ignorer. Cause réelle non confirmée, mais
  // mieux vaut ne plus jamais resserrer l'entrée gratuite sans preuve.
  //
  // Les PREMIUM ont leurs propres seuils, nettement plus stricts (déjà
  // payé -- resserrer leur deck ne peut plus faire baisser une conversion
  // qui a déjà eu lieu) : l'objectif devient "chaque carte donne envie de
  // candidater", pas juste "assez pertinente pour ne pas être hors-sujet".
  // Filet de sécurité inchangé plus bas : si ce seuil viderait le deck, on
  // retombe sur les offres les mieux classées quand même.
  const relevanceThreshold = premium
    ? (affinity.sampleSize >= 8 ? 68 : 60)
    : (affinity.sampleSize >= 8 ? 58 : 40);

  // Filet de sécurité : si ce filtre ne laisserait qu'une poignée d'offres,
  // on préfère montrer le pool complet quand même (déjà trié par score,
  // donc les moins hors-sujet en premier). Seuil sur un MINIMUM (10), pas
  // sur "vide" (>0) comme avant le 29/09 : la pénalité de localisation
  // (-30, voir computeMatchScore) plafonne au score plancher (30) toute
  // offre hors de la ville exacte du profil dès qu'aucune mobilité élargie
  // n'est déclarée -- un profil qui n'a QUE 1-2 offres littéralement dans sa
  // ville, sur 13 dans son secteur au national, tombait sous "> 0" et ne
  // voyait donc jamais que ces 1-2 cartes avant de se retrouver sur l'écran
  // "plus d'offres", malgré un vrai pool bien plus large derrière (signalé
  // par Nathan le 29/09 : "je swipe une seule fois et il n'y en a plus").
  const MIN_RELEVANT_POOL = 10;
  const filteredByRelevance = candidateOffers.filter((o) => (scores[o.id] ?? 0) > relevanceThreshold);
  const relevantOffers =
    hasPreferences && filteredByRelevance.length >= MIN_RELEVANT_POOL ? filteredByRelevance : candidateOffers;

  // « C'est trop loin » (30/10, retours des abonnés et commentaires de
  // résiliation) : le bon métier et le bon secteur suffisaient à faire passer
  // une offre à 400 km au-dessus du seuil, même pour quelqu'un qui a coché
  // « sur place uniquement ». Pour un abonné, plus que les offres proches au
  // sens de SA mobilité (geoMatch : sa ville et son département, sa région
  // s'il est mobile dans la région ou si elle a été ajoutée, toute la France
  // s'il l'a choisie, le télétravail : isNearForUser), dès qu'il y en a au
  // moins 10. Sinon, comme avant, les plus lointaines restent en fin de
  // paquet. Le deck d'avant le paiement ne change pas.
  const nearOffers = premium ? relevantOffers.filter(isNearForUser) : relevantOffers;
  // « Sur place uniquement » (4/11) : jamais de repli sur toute la France, même
  // avec moins de 10 offres proches (voir deckUsesNearOnly) ; l'écran de fin
  // propose d'élargir.
  const onSiteOnly = premium && geoProfile?.mobility === "Sur place uniquement";
  const deckPool = deckUsesNearOnly(premium, geoProfile?.mobility, nearOffers.length, MIN_RELEVANT_POOL) ? nearOffers : relevantOffers;

  // Composition du paquet (25/10) : une carte par annonce (doublons entre
  // sources retirés), le métier visé d'abord quand il y en a au moins 12
  // pas trop loin, et au plus 2 cartes par entreprise.
  // Abonné (31/10) : le bon métier près de chez lui, puis le bon métier plus
  // loin, puis les autres métiers de son secteur (subscriberOrder).
  const composed = profile
    ? diversifyByCompany(
        // 20/11 : retour à l'ordre du 31/10 pour les comptes gratuits.
        premium
          ? subscriberOrder(dedupeOffers(deckPool), fitTags)
          : preferTargetJobs(
              dedupeOffers(deckPool),
              (o) => profile.target_jobs.length > 0 && matchesTargetJob(profile, o) && geoMatch(profile, o).points >= 0,
            ),
        DECK_SIZE,
      )
    : deckPool;
  // Nouveautés en tête : pour un abonné, seulement celles qui sont proches
  // (voir isNearForUser), jamais une offre neuve à l'autre bout de la France.
  // Abonné avec un métier visé : seules les nouveautés de son métier passent devant.
  const { deck: rankedDeck, freshPicks } = orderFreshFirst(
    composed,
    scores,
    DECK_SIZE,
    undefined,
    premium ? (o) => isNearForUser(o) && (!profile?.target_jobs.length || fitTags(o).targetJob) : undefined,
  );
  const sortedOffers = pinFirst(rankedDeck, pinned, DECK_SIZE);
  // Tuto impossible (moins de 2 offres) ou déjà vu : sans Premium, le paywall.
  if (!premium && (!firstVisit || sortedOffers.length < 2)) redirect("/premium?source=after_tuto");
  // Notification « Nouveautés » à l'arrivée sur le deck : les plus récentes.
  const freshInbox = [...freshPicks]
    .sort((a, b) => b.published_at.localeCompare(a.published_at))
    .slice(0, 12)
    .map((o) => ({
      id: o.id,
      title: o.title,
      company: o.company,
      location: o.location,
      contract_type: o.contract_type,
      published_at: o.published_at,
    }));

  const reasons: Record<string, string[]> = {};
  if (profile) {
    for (const offer of sortedOffers) {
      const offerReasons = computeMatchReasons(matchProfile!, offer);
      if (offerReasons.length < 3 && affinity.isStrongContentMatch(offer)) {
        offerReasons.push("Proche d'offres que tu as aimées");
      }
      const region = sparseRegion.length > 0 ? sameRegionElsewhere(profileDep, offer.location) : null;
      // En tête : c'est ce qui explique qu'elle soit là (hors du département).
      reasons[offer.id] = region ? [`Dans ta région (${region})`, ...offerReasons].slice(0, 3) : offerReasons;
      if (offer.id === pinned?.id) reasons[offer.id] = ["L'offre que tu as ouverte", ...reasons[offer.id]].slice(0, 3);
    }
  }

  // Bandeau "X offres vers [ville], puis d'autres villes" : prévient plutôt
  // que de laisser deviner pourquoi une offre à l'autre bout du pays
  // apparaît dans le deck d'un profil basé quelque part de précis.
  let cityBanner: string | null = null;
  if (profile?.city && sortedOffers.length > 0) {
    // « Près de » = ville, agglomération ou même département (geoMatch).
    const nearCount = sortedOffers.filter((o) => o.remote_policy !== "remote" && geoMatch(geoProfile!, o).points >= 8).length;
    cityBanner =
      nearCount === sortedOffers.length
        ? `${sortedOffers.length} offre${sortedOffers.length > 1 ? "s" : ""} à ${profile.city} et alentours.`
        : sparseRegion.length > 0 && regionPool.length > 0
          ? `Peu d'offres autour de toi : on a ajouté celles de ta région (${regionName(profileDep)}).`
          : `${sortedOffers.length} offres près de ${profile.city}, puis d'autres villes.`;
  }

  const sectorLabel =
    profile && profile.sectors.length === 1
      ? profile.sectors[0]
      : profile && profile.sectors.length > 1
        ? `${profile.sectors.length} secteurs`
        : null;

  return (
    <div className="flex flex-1 flex-col items-center">
      <SwipeDeck
        offers={sortedOffers}
        scores={scores}
        reasons={reasons}
        tags={Object.fromEntries(sortedOffers.map((o) => [o.id, tags[o.id]]).filter(([, t]) => !!t))}
        userId={user.id}
        totalSwipesEver={totalSwipesEver}
        tutorial={firstVisit}
        isPremium={premium}
        onSiteOnly={onSiteOnly}
        onSiteCity={profile?.city ?? null}
        cityBanner={cityBanner}
        sectorLabel={sectorLabel}
        applicationStreak={applicationStreak}
        freshInbox={freshInbox}
        isAuto={isAutoTier(profile) || (premium && (profile?.auto_credits ?? 0) > 0)}
        autoOfferAvailable={isAutoOfferAvailable(profile)}
        autoApplySetup={{
          hasCv: !!profile?.cv_path,
          hasPhone: !!normalizePhone(profile?.phone),
          hasFullName: !!splitFullName(profile?.full_name),
        }}
      />
    </div>
  );
}
