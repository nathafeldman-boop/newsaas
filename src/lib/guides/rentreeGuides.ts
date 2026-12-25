import type { Guide } from "@/lib/guides/guidesData";

// Guides de la rentrée de janvier 2027 (25/12) : ce que cherchent collégiens,
// lycéens et étudiants entre janvier et avril (stage de 3e, Parcoursup, Mon
// Master, jobs d'été et étudiants). Dates et règles vérifiées le 25/12/2026
// sur les sites officiels cités dans « sources ».
export const RENTREE_GUIDES: Guide[] = [
  {
    slug: "job-d-ete",
    title: "Job d'été 2027 : quand postuler, à quel âge et où chercher",
    metaDescription:
      "Job d'été 2027 : les recrutements commencent dès janvier. Calendrier mois par mois, règles à 14, 16 et 18 ans, salaire minimum, secteurs qui recrutent et jobs en mairie.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["lettre-de-motivation-job-d-ete", "cv-job-etudiant", "job-etudiant", "relancer-candidature"],
    intro: [
      "Pour un job d'été 2027, commence à chercher en janvier. D'après France Travail, les recrutements d'été débutent dès janvier et s'intensifient jusqu'en avril. Tu peux travailler dès 14 ans pendant les vacances, sous conditions, et plus librement à partir de 16 ans. Il reste des places en mai et juin, mais tu as moins de choix.",
    ],
    sections: [
      {
        heading: "Quand postuler : le calendrier 2027",
        table: {
          headers: ["Période", "Ce que tu fais"],
          rows: [
            ["Janvier", "Prépare ton CV, regarde le site de ta mairie, écris aux campings et aux villages vacances"],
            ["Février et mars", "Envoie la plus grande partie de tes candidatures et relance au bout d'une semaine"],
            ["Avril", "Deuxième vague, forums jobs d'été (celui du CIDJ est prévu le 7 avril 2027 à Saint-Ouen)"],
            ["Mai et juin", "Vise les désistements, l'hôtellerie, la restauration et les supermarchés"],
            ["À partir du 3 juillet", "Début des vacances d'été : certains postes se libèrent encore"],
          ],
        },
        paragraphs: [
          "Donne toujours tes dates exactes. Un employeur choisit plus facilement quelqu'un qui est disponible tout le mois de juillet ou tout le mois d'août.",
        ],
      },
      {
        heading: "Les règles selon ton âge",
        table: {
          headers: ["Ton âge", "Ce qui est possible", "Salaire brut minimum par heure"],
          rows: [
            ["14 et 15 ans", "Seulement pendant des vacances d'au moins 14 jours, la moitié du temps au plus, 7 h par jour et 35 h par semaine au maximum", "10,01 € (80 % du Smic)"],
            ["16 ans", "Tous les types de contrat, sauf les travaux interdits aux mineurs", "10,01 € (80 % du Smic)"],
            ["17 ans", "Comme à 16 ans", "11,26 € (90 % du Smic)"],
            ["18 ans et plus", "Pas de règle particulière liée à l'âge", "12,51 € (Smic)"],
          ],
        },
        list: [
          "Avant 18 ans, il te faut l'accord de ton père, de ta mère ou de ton représentant légal.",
          "À 14 et 15 ans, c'est l'employeur qui demande l'autorisation à l'inspection du travail avant de t'embaucher.",
          "Si tu as déjà 6 mois de pratique dans le même secteur, tu touches le Smic entier, même mineur.",
          "Certaines conventions collectives prévoient mieux : demande laquelle s'applique.",
        ],
      },
      {
        heading: "Où chercher",
        list: [
          "Campings, hôtels, villages vacances et parcs de loisirs : accueil, ménage, service, animation.",
          "Restaurants, glaciers et snacks, surtout près de la mer, de la montagne et des lieux touristiques.",
          "Supermarchés et commerces : caisse, rayon, drive, pour remplacer les salariés en congés.",
          "Centres de loisirs et colonies : avec le BAFA, ou en cours de formation.",
          "Agriculture : cueillette, maraîchage, puis vendanges en fin d'été.",
          "Entrepôts, usines et agences d'intérim, le plus souvent à partir de 18 ans.",
          "Garde d'enfants, soutien scolaire, garde d'animaux : parles-en autour de toi.",
        ],
      },
      {
        heading: "Les jobs d'été en mairie : attention aux dates",
        paragraphs: [
          "Beaucoup de communes embauchent des jeunes l'été : espaces verts, entretien, accueil, médiathèque. Les conditions changent partout (âge, habiter la commune, ne pas avoir déjà eu un job d'été à la mairie) et les inscriptions ferment souvent tôt. Quelques exemples publiés pour 2027 :",
        ],
        table: {
          headers: ["Ville", "Postes", "Date limite"],
          rows: [
            ["Laval", "Animateurs des accueils de loisirs", "17 janvier 2027"],
            ["Palaiseau", "Jobs d'été pour les 16-17 ans de la ville", "6 février 2027"],
            ["Gandrange", "Jobs pour les 17-25 ans de la commune", "15 février 2027"],
            ["Orange", "Saisonniers majeurs", "20 mars 2027"],
          ],
        },
        list: ["Dès la rentrée, cherche « jobs d'été 2027 » et le nom de ta ville, ou appelle l'accueil de la mairie."],
      },
      {
        heading: "Contrat, paie et impôts",
        list: [
          "Un job d'été est un vrai contrat de travail, écrit, avec un bulletin de paie. Refuse de travailler sans être déclaré.",
          "À la fin, tu touches une indemnité de congés payés égale à 10 % des salaires perçus si tu n'as pas pris de congés.",
          "La prime de précarité n'est pas due quand le contrat est compris dans tes vacances scolaires ou universitaires.",
          "Si tu as 25 ans ou moins au 1er janvier, tes salaires ne sont pas imposables jusqu'à 3 fois le Smic mensuel sur l'année (5 405 € pour les revenus de 2025).",
          "On ne te demande jamais d'argent pour t'embaucher. Si c'est le cas, c'est une arnaque.",
        ],
      },
      {
        heading: "Décrocher ton job même sans expérience",
        list: [
          "Fais un CV d'une page avec tes disponibilités en haut. Voir [notre exemple de CV sans expérience](/guides/cv-job-etudiant).",
          "Écris un mail court et précis. Voir [nos modèles de lettre pour un job d'été](/guides/lettre-de-motivation-job-d-ete).",
          "Dans les commerces et les restaurants, passe en personne aux heures creuses.",
          "Relance une fois au bout d'une semaine : [comment relancer](/guides/relancer-candidature).",
        ],
      },
    ],
    faq: [
      { q: "Quand chercher un job d'été pour 2027 ?", a: "Dès janvier. France Travail indique que les recrutements d'été commencent en janvier et s'intensifient jusqu'en avril. Postuler juste avant la saison reste possible, avec moins de choix." },
      { q: "Peut-on travailler à 14 ou 15 ans l'été ?", a: "Oui, pendant des vacances d'au moins 14 jours, pour des travaux légers et au plus la moitié des vacances. L'employeur doit avoir l'accord de l'inspection du travail, et tes parents doivent être d'accord." },
      { q: "Combien gagne-t-on pour un job d'été à 16 ans ?", a: "Au moins 80 % du Smic avant 17 ans, soit 10,01 € brut de l'heure, et 90 % à 17 ans, soit 11,26 €. À partir de 18 ans, c'est au moins le Smic : 12,51 € brut de l'heure." },
      { q: "Faut-il déclarer son job d'été aux impôts ?", a: "Si tu as 25 ans ou moins au 1er janvier de l'année, tes salaires de job d'été et de job étudiant sont exonérés jusqu'à 3 fois le Smic mensuel sur l'année. Seule la partie au-dessus est à déclarer." },
      { q: "A-t-on droit à la prime de précarité après un job d'été ?", a: "Non, pas quand le contrat est compris dans tes vacances scolaires ou universitaires. En revanche, l'indemnité de congés payés de 10 % est due." },
    ],
    sources: [
      { label: "Le job d'été : formalités et obligations (Code du travail numérique)", url: "https://code.travail.gouv.fr/fiche-ministere-travail/job-dete-formalites-et-obligations" },
      { label: "À partir de quel âge peut-on travailler ? (service-public.gouv.fr)", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F1649" },
      { label: "Emploi saisonnier : quand et comment postuler (France Travail)", url: "https://www.francetravail.fr/region/auvergne-rhone-alpes/candidat/opportunites-demploi/emploi-saisonnier/emploi-saisonnier-quand-et-comme.html" },
      { label: "Déclarer un job d'été ou étudiant (economie.gouv.fr)", url: "https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mon-impot-sur-le-revenu/job-dete-travail-etudiant-stage-comment-declarer-ces-revenus" },
      { label: "Jobs d'été 2027 (Ville de Palaiseau)", url: "http://www.ville-palaiseau.fr/information-transversale/offres-demploi/jobs-dete-2027" },
      { label: "Accueils de loisirs, été 2027 (Ville de Laval)", url: "https://www.laval.fr/autre/actualites/la-ville-de-laval-recrute-pour-ses-accueils-de-loisirs-cet-ete-1-13214" },
      { label: "Agents saisonniers 2027 (Ville d'Orange)", url: "https://www.ville-orange.fr/wp-content/uploads/2026/12/20261201_ORA_drh_pub_saisonniers2027_e_vf.pdf" },
      { label: "Jobs étudiants 2027 (Ville de Gandrange)", url: "https://gandrange.fr/ad_attachment/Offres_emploi/Offres_Jobs_Etudiants_Gandrange_2027-v3.pdf" },
    ],
  },
  {
    slug: "lettre-de-motivation-job-d-ete",
    title: "Lettre de motivation job d'été 2027 : 4 modèles à copier",
    metaDescription:
      "4 modèles de lettre et de mail pour un job d'été : sans expérience, mairie, camping ou restaurant, supermarché. Quoi écrire, quoi éviter et quand relancer.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["job-d-ete", "cv-job-etudiant", "job-etudiant", "relancer-candidature"],
    intro: [
      "Pour un job d'été, ta lettre tient en 8 à 12 lignes. L'employeur veut savoir trois choses : tes dates, si tu peux venir facilement, et si on peut compter sur toi. Copie le modèle le plus proche de ta situation, puis remplace ce qui est entre crochets.",
    ],
    sections: [
      {
        heading: "Ce que ta lettre doit dire",
        list: [
          "Le poste que tu vises et tes dates exactes (« du 5 juillet au 14 août 2027 »).",
          "Ton âge si tu es mineur : l'employeur doit le savoir tout de suite.",
          "Comment tu viens : à pied, à vélo, en bus, ou si tu as besoin d'un logement.",
          "Une preuve concrète que tu es fiable : baby-sitting, sport en club, projet au lycée, aide dans une association.",
        ],
      },
      {
        heading: "Modèle 1 : sans expérience",
        paragraphs: [
          "Objet : Candidature job d'été, du [date] au [date]",
          "Madame, Monsieur,",
          "J'ai [âge] ans et je suis en [classe ou formation]. Je cherche un job d'été et je suis disponible du [date] au [date], y compris le week-end. J'habite à [ville] et je peux venir en [moyen de transport].",
          "C'est mon premier emploi. Cette année, j'ai [exemple précis : gardé deux enfants chaque mercredi, entraîné les plus jeunes de mon club, organisé la kermesse du lycée]. J'y ai appris à être à l'heure et à tenir mes engagements.",
          "Je peux passer vous rencontrer quand cela vous arrange. Mon CV est en pièce jointe.",
          "Cordialement, [Prénom Nom], [téléphone]",
        ],
      },
      {
        heading: "Modèle 2 : job d'été à la mairie",
        paragraphs: [
          "Objet : Candidature job d'été 2027, service [espaces verts, accueil, médiathèque]",
          "Madame, Monsieur,",
          "J'ai [âge] ans et j'habite [commune] depuis [durée]. Je souhaite travailler pour la commune pendant l'été 2027. Je suis disponible du [date] au [date].",
          "Le service [service] m'intéresse parce que [raison précise]. Si besoin, je peux aussi rejoindre un autre service.",
          "Vous trouverez avec ce message mon CV et les pièces demandées. Je suis disponible pour un entretien.",
          "Cordialement, [Prénom Nom], [adresse], [téléphone]",
        ],
      },
      {
        heading: "Modèle 3 : camping, hôtel ou restaurant",
        paragraphs: [
          "Objet : Saison d'été 2027, poste de [réception, service, ménage]",
          "Bonjour,",
          "Je cherche un poste de [poste] pour la saison 2027. Je suis disponible tout le mois de [mois], midi, soir et week-end compris. Je parle [langues et niveau].",
          "[Une phrase sur ton expérience, ou : je n'ai pas encore travaillé dans ce secteur, mais j'apprends vite et l'effort physique ne me fait pas peur.]",
          "[Je peux me loger sur place / J'aurais besoin d'un logement : est-ce possible chez vous ?]",
          "Je peux vous appeler cette semaine pour en parler. Merci, [Prénom Nom], [téléphone]",
        ],
      },
      {
        heading: "Modèle 4 : supermarché ou magasin",
        paragraphs: [
          "Objet : Renfort d'été, du [date] au [date]",
          "Bonjour,",
          "Je connais votre magasin de [ville], où je viens souvent, et je cherche un job pour cet été. Je suis disponible du [date] au [date], [nombre] heures par semaine, y compris tôt le matin et le samedi.",
          "Je peux aider en caisse, en rayon ou au drive. [Une preuve : j'ai tenu le stand de mon association, je suis à l'aise avec les chiffres.]",
          "J'habite à [durée] du magasin. Je repasserai [jour] pour vous rencontrer. Merci, [Prénom Nom], [téléphone]",
        ],
      },
      {
        heading: "Les erreurs qui te font perdre la place",
        list: [
          "Oublier tes dates, ou écrire « disponible cet été ».",
          "Envoyer le même texte à tout le monde avec le mauvais nom d'entreprise.",
          "Dire seulement que tu as besoin d'argent. C'est normal, mais parle surtout de ce que tu peux faire.",
          "Donner une adresse mail fantaisiste ou un numéro où tu ne réponds pas.",
          "Attendre : [les recrutements commencent dès janvier](/guides/job-d-ete).",
        ],
      },
    ],
    faq: [
      { q: "Une lettre de motivation est-elle obligatoire pour un job d'été ?", a: "Non, sauf si l'annonce la demande, ce qui arrive souvent en mairie. Un mail de 8 lignes avec ton CV suffit dans la plupart des commerces, des campings et des restaurants." },
      { q: "Que mettre quand on n'a jamais travaillé ?", a: "Un exemple concret où l'on a pu compter sur toi : baby-sitting, sport en club, bénévolat, projet scolaire. Un seul exemple précis vaut mieux qu'une liste de qualités." },
      { q: "Quelle longueur pour une lettre de job d'été ?", a: "8 à 12 lignes. L'employeur lit vite : tes dates et le poste doivent être visibles dès les premières lignes." },
      { q: "Quand relancer après une candidature ?", a: "Une fois, environ une semaine après l'envoi, par téléphone ou en passant sur place pour un commerce." },
    ],
  },
  {
    slug: "cv-job-etudiant",
    title: "CV job étudiant ou job d'été sans expérience : exemple à copier",
    metaDescription:
      "Un exemple de CV à copier pour un job étudiant ou un job d'été quand tu n'as jamais travaillé : quoi mettre à 16, 17 ou 18 ans, dans quel ordre, et les erreurs à éviter.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["job-d-ete", "job-etudiant", "lettre-de-motivation-job-d-ete", "soft-skills-cv"],
    intro: [
      "Tu peux faire un bon CV sans avoir jamais travaillé. Pour un job étudiant ou un job d'été, l'employeur regarde d'abord tes disponibilités, puis les preuves que tu es sérieux. Une page suffit. Voici un exemple complet et comment remplir chaque partie.",
    ],
    sections: [
      {
        heading: "L'ordre des rubriques",
        list: [
          "Ton nom, ton téléphone, ton mail et ta ville. Pas besoin de ton adresse complète.",
          "Le poste visé et tes disponibilités, juste en dessous. C'est la ligne la plus importante.",
          "Tes expériences, même petites : garde d'enfants, stage de 3e ou de seconde, aide dans une association, vente au marché.",
          "Ta formation : classe ou diplôme en cours, établissement, année.",
          "Ce que tu sais faire : langues avec ton niveau, permis, PSC1, BAFA, logiciels.",
          "Tes activités, si elles montrent quelque chose : sport en club depuis 5 ans, délégué, musique.",
        ],
      },
      {
        heading: "Exemple de CV sans expérience (personnage fictif)",
        paragraphs: [
          "Sam Martin, 17 ans, Tours. 06 00 00 00 00, sam.martin@exemple.fr",
          "Job d'été : vente, caisse ou accueil. Disponible du 5 juillet au 28 août 2027, week-ends compris.",
        ],
        table: {
          headers: ["Rubrique", "Contenu"],
          rows: [
            ["Expériences", "Garde de deux enfants (4 et 7 ans), chaque mercredi depuis septembre 2025 : repas, devoirs, trajets"],
            ["", "Stage d'observation en seconde, magasin de sport, juin 2026 : accueil des clients, mise en rayon"],
            ["", "Bénévole à la buvette du club de handball, 6 tournois : encaissement, gestion du stock"],
            ["Formation", "Terminale STMG, lycée à Tours, bac prévu en 2027"],
            ["Compétences", "Anglais B1, espagnol A2, PSC1 obtenu en 2025"],
            ["Activités", "Handball en club depuis 2019, capitaine depuis un an"],
          ],
        },
      },
      {
        heading: "Transformer une petite expérience en preuve",
        table: {
          headers: ["Au lieu de", "Écris"],
          rows: [
            ["Baby-sitting", "Garde de deux enfants chaque mercredi pendant un an"],
            ["Stage de 3e", "Stage d'une semaine en boulangerie : accueil des clients, préparation des commandes"],
            ["Sportif", "Basket en club depuis 4 ans, deux entraînements par semaine"],
            ["Motivé et dynamique", "À supprimer : ton expérience doit le montrer"],
          ],
        },
        paragraphs: ["Écris seulement ce qui est vrai. L'employeur peut te poser une question sur chaque ligne."],
      },
      {
        heading: "Adapter ton CV au job",
        list: [
          "Commerce : le contact avec les gens, l'encaissement, les samedis disponibles.",
          "Restauration : la rapidité, le travail debout, les soirs et les week-ends.",
          "Garde d'enfants : l'âge des enfants que tu as gardés, le PSC1, un numéro de parent d'accord pour être appelé.",
          "Mairie : la commune où tu habites, ton âge et les dates demandées dans l'annonce.",
        ],
      },
      {
        heading: "Les erreurs à éviter",
        list: [
          "Deux pages, ou un modèle si chargé qu'on ne trouve pas ton téléphone.",
          "Un fichier nommé « CV final 3 » : envoie un PDF nommé « CV-Prenom-Nom ».",
          "Des barres de niveau (« anglais 70 % ») : écris A2, B1 ou B2.",
          "Ton numéro de sécurité sociale ou une copie de ta carte d'identité : on ne les donne qu'à l'embauche.",
        ],
        paragraphs: ["Pour le mettre en page gratuitement, utilise [notre générateur de CV](/outils/cv-stage)."],
      },
    ],
    faq: [
      { q: "Que mettre sur un CV quand on a 16 ans ?", a: "Tes disponibilités, ta classe, ton stage d'observation, les gardes d'enfants, le sport en club, le bénévolat et les langues. Une page à moitié pleine mais précise vaut mieux qu'une page remplie de qualités." },
      { q: "Faut-il une photo sur un CV de job étudiant ?", a: "Non, ce n'est pas obligatoire. Si tu en mets une, choisis un portrait simple sur fond clair." },
      { q: "Faut-il indiquer son âge ?", a: "Si tu es mineur, oui, c'est utile : l'employeur doit respecter des règles particulières. Si tu es majeur, tu n'es pas obligé." },
      { q: "Peut-on mettre son stage de 3e sur son CV ?", a: "Oui, tant que tu n'as pas beaucoup d'expérience. Précise le lieu, la durée et une ou deux choses que tu as faites ou observées." },
    ],
  },
  {
    slug: "job-etudiant",
    title: "Job étudiant 2027 : où chercher, heures, salaire et bourse",
    metaDescription:
      "Trouver un job étudiant en 2027 : les sites utiles, les jobs compatibles avec les cours, les vacances de février, le salaire, la bourse du Crous, les impôts et les 964 heures.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["cv-job-etudiant", "job-d-ete", "bourse-et-alternance", "alternance-vs-stage"],
    intro: [
      "Janvier est un bon moment pour chercher un job étudiant : ton emploi du temps du second semestre est connu et tu peux donner des horaires précis. Tu as le droit de travailler tout en gardant ta bourse du Crous, à condition d'aller en cours et aux examens. Voici où chercher et les règles à connaître.",
    ],
    sections: [
      {
        heading: "Où trouver un job étudiant",
        list: [
          "Jobaviz, le site des Crous réservé aux jobs étudiants.",
          "Ton université et ton Crous : bibliothèque, tutorat, accueil, restaurants universitaires.",
          "Les commerces et restaurants autour de chez toi et de ton campus, en passant aux heures creuses.",
          "Les familles : garde d'enfants à la sortie de l'école, soutien scolaire.",
          "Les agences d'intérim, pour l'événementiel, les inventaires et la logistique.",
          "France Travail, en filtrant sur le temps partiel. Attention : consulter les offres ne pose pas de problème, mais être inscrit comme demandeur d'emploi ne se cumule pas avec la bourse du Crous.",
        ],
      },
      {
        heading: "Quel job avec quel emploi du temps ?",
        table: {
          headers: ["Tes disponibilités", "Idées de jobs"],
          rows: [
            ["Fins d'après-midi", "Garde d'enfants, soutien scolaire, accueil"],
            ["Soirs", "Restauration, spectacle, livraison en salarié"],
            ["Samedi et dimanche", "Vente, caisse, boulangerie, événementiel"],
            ["Mercredi", "Centre de loisirs (BAFA), clubs de sport"],
            ["Pendant les vacances", "Animation, stations de ski, hôtellerie, remplacements"],
          ],
        },
        paragraphs: [
          "Avant de signer, compte aussi les trajets et les semaines d'examens. Demande tout de suite si tes horaires peuvent être réduits pendant les partiels.",
        ],
      },
      {
        heading: "Travailler pendant les vacances de février 2027",
        table: {
          headers: ["Zone", "Vacances d'hiver 2027"],
          rows: [
            ["Zone C", "Du 6 au 22 février"],
            ["Zone A", "Du 13 février au 1er mars"],
            ["Zone B", "Du 20 février au 8 mars"],
          ],
        },
        list: [
          "Les centres de loisirs recrutent des animateurs avant chaque période de vacances. À Douai, par exemple, la date limite pour l'hiver 2027 est le 22 janvier.",
          "Les stations de ski ont besoin de monde pendant quatre semaines, du 6 février au 8 mars : service, ménage, location de matériel.",
          "Les parents qui travaillent cherchent des gardes d'enfants à la journée.",
        ],
      },
      {
        heading: "Salaire, bourse et impôts",
        list: [
          "À partir de 18 ans, tu touches au moins le Smic : 12,51 € brut de l'heure depuis le 1er décembre 2026.",
          "Pour 10 heures par semaine, cela fait environ 542 € brut par mois.",
          "Bourse du Crous : tu peux la cumuler avec un job si tu restes assidu. Pas avec un contrat d'apprentissage ou de professionnalisation : voir [bourse et alternance](/guides/bourse-et-alternance).",
          "Impôts : si tu as 25 ans ou moins au 1er janvier, tes salaires sont exonérés jusqu'à 3 fois le Smic mensuel par an (5 405 € pour les revenus de 2025), jobs d'été compris.",
          "Prime d'activité : un étudiant doit gagner plus de 1 162,80 € par mois pour y avoir droit. La plupart des jobs à temps partiel n'y arrivent pas.",
        ],
      },
      {
        heading: "Étudiant étranger : la limite des 964 heures",
        paragraphs: [
          "Avec un visa long séjour ou une carte de séjour « étudiant », tu peux travailler jusqu'à 964 heures par an, soit 60 % de la durée légale, sans demander d'autorisation de travail. L'année se compte à partir de la délivrance de la carte ou de la validation du visa. Au-delà, l'employeur doit demander une autorisation : si tu dépasses sans elle, tu risques de perdre ton titre de séjour.",
        ],
      },
      {
        heading: "Job, stage ou alternance ?",
        paragraphs: [
          "Un job étudiant te fait gagner de l'argent à côté de tes études. Un stage ou une alternance en fait partie et compte pour ton futur métier. Si tu travailles déjà beaucoup d'heures, regarde [les différences entre alternance et stage](/guides/alternance-vs-stage) : en alternance, tu es salarié et ta formation est payée.",
        ],
      },
    ],
    faq: [
      { q: "Peut-on travailler en étant boursier du Crous ?", a: "Oui, à condition d'aller en cours et aux examens. Le cumul n'est pas possible avec un contrat d'apprentissage ou de professionnalisation, ni en étant inscrit à France Travail comme demandeur d'emploi." },
      { q: "Combien d'heures peut travailler un étudiant ?", a: "Un étudiant français majeur suit les règles de tous les salariés. Un étudiant étranger avec un titre « étudiant » est limité à 964 heures par an sans autorisation de travail." },
      { q: "Combien gagne-t-on avec un job étudiant de 10 heures par semaine ?", a: "Au Smic (12,51 € brut de l'heure), environ 542 € brut par mois." },
      { q: "Faut-il s'inscrire à France Travail pour trouver un job étudiant ?", a: "Non. Tu peux consulter les offres sans être inscrit. Si tu as une bourse du Crous, ne t'inscris pas comme demandeur d'emploi : ce n'est pas cumulable." },
    ],
    sources: [
      { label: "Étudiant salarié : cumul avec la bourse (Crous)", url: "https://www.lescrous.fr/espace-partenaires/les-situations-rencontrees-par-les-etudiants/etudiant-salarie-ou-entrepreneur" },
      { label: "Trouver un job étudiant (etudiant.gouv.fr)", url: "https://www.etudiant.gouv.fr/fr/trouver-un-job-etudiant-904" },
      { label: "Prime d'activité : étudiant, stagiaire, apprenti (service-public.gouv.fr)", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F33375" },
      { label: "Un étudiant non européen peut-il travailler en France ? (service-public.gouv.fr)", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2713" },
      { label: "Déclarer un job étudiant (economie.gouv.fr)", url: "https://www.economie.gouv.fr/particuliers/impots-et-fiscalite/gerer-mon-impot-sur-le-revenu/job-dete-travail-etudiant-stage-comment-declarer-ces-revenus" },
      { label: "Calendrier scolaire (Légifrance)", url: "https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000052416058" },
      { label: "Jobs pendant les vacances (Ville de Douai)", url: "https://multicite-ville-douai-production.mgcloud.fr/vous-recherchez-un-job-pendant-les-vacances" },
    ],
  },
  {
    slug: "entreprises-stage-de-3e",
    title: "Stage de 3e : quelles entreprises prennent des stagiaires ?",
    metaDescription:
      "Où faire son stage de 3e : les entreprises, commerces et services publics à contacter, à qui demander, quels métiers on y voit, et une méthode pour avoir des réponses.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["pas-de-stage-de-3e", "lettre-de-motivation-stage-3e", "rapport-de-stage-3e", "stage-de-3e"],
    intro: [
      "Entreprises, associations et services publics peuvent accueillir un élève de 3e pour ses 5 jours d'observation. Aucune liste officielle ne dit qui accepte à coup sûr : cela dépend de chaque lieu et de la semaine. Mais certains endroits sont plus faciles à convaincre que d'autres. Voici lesquels, et à qui t'adresser.",
    ],
    sections: [
      {
        heading: "Les lieux à contacter en premier",
        table: {
          headers: ["Lieu", "À qui parler", "Ce que tu peux y observer"],
          rows: [
            ["Boulangerie, fleuriste, coiffeur", "Le ou la gérante, sur place", "La fabrication, la vente, l'accueil des clients"],
            ["Magasin de sport, de vêtements, supermarché", "Le responsable du magasin", "La mise en rayon, le stock, le conseil"],
            ["Pharmacie, opticien, vétérinaire", "Le ou la titulaire", "La santé, le conseil, la gestion"],
            ["École maternelle ou primaire", "La direction de l'école", "Les métiers de l'enseignement et de la petite enfance"],
            ["Mairie, médiathèque, piscine", "Le service des ressources humaines", "Les métiers du service public"],
            ["Garage, menuiserie, artisan", "Le patron ou la patronne", "La réparation, la fabrication (sans toucher aux machines interdites)"],
            ["Agence, cabinet comptable, architecte, avocat", "L'accueil, par téléphone puis par mail", "Le travail de bureau, les rendez-vous, les projets"],
            ["Restaurant, hôtel", "La direction, hors des heures de service", "La cuisine, la salle, la réception"],
          ],
        },
      },
      {
        heading: "Où tu as le plus de chances",
        list: [
          "Là où quelqu'un te connaît : les collègues de tes parents, tes voisins, ton club, les commerces où tu vas souvent.",
          "Les petites structures : une seule personne décide, et elle peut te répondre tout de suite.",
          "Les lieux près de chez toi : tu y vas à pied et tu peux te présenter en personne.",
          "Les grandes entreprises prennent aussi des élèves, mais souvent plusieurs mois à l'avance et par un formulaire.",
        ],
      },
      {
        heading: "Trouver des offres près de chez toi",
        list: [
          "Sur Stageio, regarde [les offres de stage de 3e ville par ville](/stage-de-3e).",
          "Sur 1élève1stage, la plateforme de l'État, avec ton compte ÉduConnect.",
          "Au collège : ton professeur principal ou la documentaliste ont souvent la liste des lieux qui ont accueilli des élèves les années d'avant.",
        ],
      },
      {
        heading: "Un secteur attirant mais plus difficile",
        table: {
          headers: ["Tu rêves de", "Pourquoi c'est difficile", "Essaie plutôt"],
          rows: [
            ["Hôpital", "Secret médical, hygiène, peu de places", "Pharmacie, cabinet dentaire, kiné, opticien"],
            ["Police ou gendarmerie", "Places limitées, demande à faire tôt", "Police municipale, tribunal, cabinet d'avocat"],
            ["Jeux vidéo", "Peu de studios, beaucoup de demandes", "Agence web, magasin d'informatique, école d'informatique"],
            ["Aéroport", "Zones sécurisées", "Agence de voyages, aéroclub, logistique"],
            ["Télévision, radio", "Peu de places", "Radio locale, journal local, agence de communication"],
          ],
        },
      },
      {
        heading: "La méthode en une semaine",
        list: [
          "Jour 1 : écris 15 lieux accessibles depuis chez toi, avec leur téléphone.",
          "Jours 2 et 3 : passe dans les commerces en dehors des heures de pointe, avec ta lettre et tes dates.",
          "Jour 4 : appelle les bureaux, les écoles et la mairie, puis envoie ton mail. Voir [nos modèles de lettre](/guides/lettre-de-motivation-stage-3e).",
          "Jour 7 : relance ceux qui n'ont pas répondu.",
          "Dès qu'on te dit oui, fais signer la convention du collège. Sans elle, le stage ne peut pas commencer.",
        ],
      },
    ],
    faq: [
      { q: "Quelles entreprises acceptent les stagiaires de 3e ?", a: "Les entreprises, les associations et les services publics peuvent le faire, sans y être obligés. Les plus simples à convaincre sont souvent les petits commerces, les écoles, les pharmacies, les artisans et les lieux où quelqu'un te connaît." },
      { q: "Une entreprise peut-elle refuser un stagiaire de 3e ?", a: "Oui. Accueillir un élève n'est pas une obligation pour elle. C'est pour cela qu'il faut contacter plusieurs lieux en même temps." },
      { q: "Peut-on faire son stage de 3e dans deux entreprises ?", a: "Oui, si ton collège est d'accord : les 5 jours peuvent être consécutifs ou non. Il faut alors une convention pour chaque lieu." },
      { q: "Peut-on faire son stage de 3e avec ses parents ?", a: "Oui, si leur employeur et ton collège acceptent. Tu découvriras plus de choses en suivant un de leurs collègues plutôt qu'eux." },
    ],
    sources: [
      { label: "Séquences d'observation : circulaire du 21 novembre 2025 (Bulletin officiel)", url: "https://www.education.gouv.fr/bo/2025/Hebdo47/MENE2517062C" },
      { label: "Le stage de 3e (ministère de l'Éducation nationale)", url: "https://www.education.gouv.fr/stage-de-3e-des-informations-pour-accompagner-l-organisation-et-le-suivi-du-stage-306708" },
      { label: "Stages d'un jeune de moins de 16 ans (service-public.gouv.fr)", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F1882" },
    ],
  },
  {
    slug: "pas-de-stage-de-3e",
    title: "Pas de stage de 3e trouvé : que faire à la dernière minute ?",
    metaDescription:
      "Ton stage de 3e approche et tu n'as rien trouvé ? Le plan pour les derniers jours : à qui demander, quoi dire au téléphone, ce que le collège peut faire et si tu risques quelque chose.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["entreprises-stage-de-3e", "lettre-de-motivation-stage-3e", "stage-de-3e", "stage-decouverte"],
    intro: [
      "Tu peux encore trouver, même à quelques jours du début. Préviens ton professeur principal aujourd'hui, puis va voir les commerces et les écoles de ton quartier en personne : c'est plus rapide qu'un mail. Beaucoup d'élèves sont dans ton cas, et le collège est là pour t'aider.",
    ],
    sections: [
      {
        heading: "Aujourd'hui : préviens ton collège",
        list: [
          "Dis à ton professeur principal où tu en es et qui tu as déjà contacté.",
          "Demande la liste des lieux qui ont accueilli des élèves les années précédentes.",
          "Demande si tu peux décaler ton stage. Les 5 jours peuvent être séparés, et la circulaire prévoit que le stage se fasse entre les vacances de la Toussaint et celles de printemps.",
          "Récupère une convention vierge : tu pourras la faire signer dès que quelqu'un accepte.",
        ],
      },
      {
        heading: "Les 48 premières heures",
        list: [
          "Fais une liste de 10 lieux où tu peux aller à pied ou en bus.",
          "Passe en personne en milieu de matinée ou d'après-midi, avec tes dates et ta convention.",
          "Demande à tes parents, à leurs collègues, à tes voisins, à ton club et à ton ancienne école primaire.",
          "Regarde [les offres de stage de 3e dans ta ville](/stage-de-3e) et la plateforme 1élève1stage.",
        ],
      },
      {
        heading: "Quoi dire en entrant dans un magasin",
        paragraphs: [
          "« Bonjour, je m'appelle [prénom], je suis en 3e au collège [nom]. Je cherche un stage d'observation de 5 jours, du [date] au [date]. Est-ce que je peux parler à la personne responsable ? Je regarde et j'aide un peu si c'est possible. Le collège fournit la convention. »",
          "Si on te dit non, demande : « Est-ce que vous connaissez quelqu'un dans le quartier qui pourrait m'accueillir ? » Cette question aide souvent à avancer.",
        ],
      },
      {
        heading: "Quoi dire au téléphone",
        paragraphs: [
          "« Bonjour, je suis élève de 3e et je cherche un stage d'observation du [date] au [date]. À qui dois-je envoyer ma demande ? » Note le nom et l'adresse mail, puis envoie [une lettre courte](/guides/lettre-de-motivation-stage-3e) dans l'heure.",
        ],
      },
      {
        heading: "Si tu ne trouves vraiment pas",
        list: [
          "Le stage est obligatoire en 3e, mais ne pas trouver n'est pas une faute. C'est ton collège qui décide de la suite avec toi.",
          "Selon les collèges, on peut te proposer d'autres dates, un lieu partenaire, ou d'aller au collège pendant la semaine.",
          "Le stage n'est pas une épreuve du brevet. Tu peux présenter un autre projet à l'oral.",
          "N'invente jamais un stage et ne commence pas sans convention signée.",
        ],
      },
    ],
    faq: [
      { q: "Que se passe-t-il si je ne trouve pas de stage de 3e ?", a: "Préviens ton professeur principal le plus tôt possible. Le collège peut te proposer un lieu partenaire, d'autres dates ou une solution sur place : cela dépend de l'établissement." },
      { q: "Le stage de 3e compte-t-il pour le brevet ?", a: "Le stage n'est pas une épreuve. Tu peux choisir de le présenter à l'oral du brevet, mais ce n'est pas obligatoire." },
      { q: "Peut-on faire son stage de 3e à une autre date que sa classe ?", a: "C'est possible si ton collège accepte. Demande-le avant de t'engager avec une entreprise, car c'est lui qui signe la convention." },
      { q: "Peut-on commencer sans convention ?", a: "Non. La convention doit être signée par ton responsable légal, le collège et le lieu d'accueil avant le premier jour." },
    ],
    sources: [
      { label: "Séquences d'observation : circulaire du 21 novembre 2025 (Bulletin officiel)", url: "https://www.education.gouv.fr/bo/2025/Hebdo47/MENE2517062C" },
      { label: "Épreuves du brevet à partir de 2027 (Bulletin officiel)", url: "https://www.education.gouv.fr/bo/2026/Hebdo4/MENE2623228N" },
    ],
  },
  {
    slug: "lettre-de-motivation-stage-3e",
    title: "Lettre de motivation stage de 3e : 5 exemples à recopier",
    metaDescription:
      "5 exemples de lettre et de mail pour demander un stage de 3e : modèle simple, magasin, école, pharmacie ou vétérinaire, bureau. Avec l'objet du mail et quoi écrire quand on n'a pas d'idée.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["entreprises-stage-de-3e", "pas-de-stage-de-3e", "rapport-de-stage-3e", "stage-de-3e"],
    intro: [
      "Pour un stage de 3e, ta lettre doit être courte : qui tu es, tes dates, pourquoi ce lieu. Personne n'attend d'expérience. Recopie l'exemple qui te convient, à la main ou par mail, et change ce qui est entre crochets.",
    ],
    sections: [
      {
        heading: "Exemple 1 : la lettre simple, pour tous les lieux",
        paragraphs: [
          "[Prénom Nom], [adresse], [téléphone d'un parent]",
          "Objet : demande de stage d'observation de 3e, du [date] au [date]",
          "Madame, Monsieur,",
          "Je suis élève de 3e au collège [nom], à [ville]. Je dois faire un stage d'observation de 5 jours, du [date] au [date].",
          "J'aimerais le faire chez vous parce que [une raison vraie : j'aime cuisiner, je viens souvent dans votre magasin, je voudrais découvrir le métier de…].",
          "Je suis sérieux(se) et ponctuel(le). Le collège fournit la convention à signer. Je peux venir vous rencontrer après les cours ou le mercredi.",
          "Je vous remercie d'avoir lu ma demande et vous prie d'agréer, Madame, Monsieur, mes salutations respectueuses.",
          "[Prénom Nom, signature]",
        ],
      },
      {
        heading: "Exemple 2 : un magasin",
        paragraphs: [
          "Bonjour, je suis en 3e au collège [nom] et je cherche un stage d'observation du [date] au [date]. J'aimerais voir comment fonctionne un magasin : l'arrivée des produits, la mise en rayon, le conseil aux clients. J'habite à [durée] de chez vous. Puis-je passer vous voir mercredi ? Merci, [Prénom Nom], [téléphone]",
        ],
      },
      {
        heading: "Exemple 3 : une école maternelle ou primaire",
        paragraphs: [
          "Madame la Directrice, Monsieur le Directeur, je suis en 3e au collège [nom] [et j'étais élève dans votre école jusqu'en CM2]. J'aimerais faire mon stage d'observation dans une classe, du [date] au [date], pour découvrir le métier d'enseignant et celui d'Atsem. [Je garde souvent mes petits cousins et j'aime expliquer.] Le collège vous enverra la convention. Je vous remercie, [Prénom Nom]",
        ],
      },
      {
        heading: "Exemple 4 : une pharmacie, un vétérinaire, un opticien",
        paragraphs: [
          "Bonjour, je suis en 3e et je m'intéresse aux métiers de la santé [ou : aux animaux]. Je cherche un lieu où observer du [date] au [date]. Je sais que je ne pourrai pas toucher aux médicaments ni assister à tout, et que ce que j'entendrai devra rester confidentiel. J'aimerais surtout comprendre vos journées et vos études. Merci de votre réponse, [Prénom Nom], [téléphone]",
        ],
      },
      {
        heading: "Exemple 5 : un bureau, une agence, un cabinet",
        paragraphs: [
          "Objet : stage d'observation de 3e, du [date] au [date]",
          "Bonjour Madame, Monsieur, je suis en 3e au collège [nom]. J'aimerais découvrir le métier de [métier] et j'ai vu que votre [agence, cabinet] [ce que fait l'entreprise]. Pourriez-vous m'accueillir 5 jours, du [date] au [date] ? Je peux observer plusieurs personnes de l'équipe, selon vos disponibilités. Je joins mon CV. Merci, [Prénom Nom], [téléphone]",
        ],
      },
      {
        heading: "Tu ne sais pas quoi mettre dans « pourquoi vous » ?",
        table: {
          headers: ["Ce que tu aimes", "Ta phrase"],
          rows: [
            ["Bouger, le sport", "« Je ne me vois pas assis toute la journée et j'aimerais voir un métier actif. »"],
            ["Dessiner, créer", "« J'aime dessiner et je voudrais comprendre comment on en fait un métier. »"],
            ["Aider les autres", "« J'aime aider et je me demande si un métier de contact me plairait. »"],
            ["Aucune idée", "« Je n'ai pas encore choisi de métier. J'aimerais découvrir le vôtre pour savoir s'il me plaît. »"],
          ],
        },
        paragraphs: ["La dernière phrase est honnête et elle marche très bien : le stage de 3e sert justement à découvrir."],
      },
      {
        heading: "Avant d'envoyer",
        list: [
          "Relis à voix haute, puis fais relire par un adulte.",
          "Vérifie les dates données par ton collège.",
          "Change le nom de l'entreprise dans chaque lettre.",
          "Relance au bout d'une semaine, par téléphone ou en passant.",
          "Tu n'as pas encore de lieu ? Voir [les entreprises à contacter](/guides/entreprises-stage-de-3e).",
        ],
      },
    ],
    faq: [
      { q: "Faut-il une lettre de motivation pour un stage de 3e ?", a: "Ce n'est pas obligatoire, mais beaucoup de lieux en demandent une. Dans un commerce, te présenter en personne avec une lettre courte est souvent le plus efficace." },
      { q: "La lettre doit-elle être écrite à la main ?", a: "Non, sauf si le lieu ou ton collège le demande. Par mail, écris directement ta demande dans le message." },
      { q: "Quelle longueur pour une lettre de stage de 3e ?", a: "Une demi-page : 6 à 10 lignes suffisent." },
      { q: "Faut-il un CV en 3e ?", a: "Rarement. Si on t'en demande un, mets ta classe, tes langues, tes activités et tes centres d'intérêt sur une page." },
    ],
  },
  {
    slug: "rapport-de-stage-3e",
    title: "Rapport de stage de 3e : plan, exemple rédigé et oral 2027",
    metaDescription:
      "Rapport de stage de 3e : le plan partie par partie, un exemple d'introduction et de conclusion, les questions à poser pendant la semaine et l'oral du brevet 2027.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["stage-de-3e", "entreprises-stage-de-3e", "soutenance-de-stage", "rapport-de-stage"],
    intro: [
      "Un rapport de stage de 3e raconte ta semaine et dit ce que tu en retiens. C'est ton collège qui fixe le plan, la longueur et la date : ses consignes passent avant tout modèle. S'il ne donne pas de plan, celui-ci fonctionne.",
    ],
    sections: [
      {
        heading: "Le plan du rapport",
        table: {
          headers: ["Partie", "Ce que tu écris"],
          rows: [
            ["Page de garde", "Ton nom, ta classe, le collège, le lieu et les dates du stage, le nom de ton tuteur"],
            ["Sommaire", "Les parties et les pages, à faire en dernier"],
            ["Introduction", "Où tu es allé, comment tu as trouvé, ce que tu voulais découvrir"],
            ["Le lieu", "Ce qu'il fait, pour qui, combien de personnes y travaillent"],
            ["Ta semaine", "Ce que tu as vu et fait, avec deux ou trois moments précis"],
            ["Un métier", "Les tâches, les études, les bons et les mauvais côtés"],
            ["Conclusion", "Ce que tu as appris et ce que ça change pour ton orientation"],
            ["Annexes", "Photos et documents, avec l'accord du lieu"],
          ],
        },
      },
      {
        heading: "Pendant le stage : prends des notes chaque soir",
        list: [
          "Ce que j'ai fait aujourd'hui, et avec qui.",
          "Une chose que je ne savais pas.",
          "Un mot de métier que j'ai appris, avec sa définition.",
          "Ce qui m'a plu, ce qui m'a ennuyé.",
        ],
        paragraphs: ["Cinq minutes par soir suffisent. Le week-end d'après, la moitié du rapport est déjà écrite."],
      },
      {
        heading: "10 questions à poser à un professionnel",
        list: [
          "Quel est votre métier, en une phrase ?",
          "À quoi ressemble une journée normale ?",
          "Quelles études avez-vous faites ?",
          "Pourquoi avez-vous choisi ce métier ?",
          "Qu'est-ce que vous préférez ?",
          "Qu'est-ce qui est le plus difficile ?",
          "Quelles qualités faut-il ?",
          "Travaillez-vous le soir ou le week-end ?",
          "Comment ce métier a-t-il changé ?",
          "Quel conseil donneriez-vous à un élève de 3e ?",
        ],
      },
      {
        heading: "Exemple d'introduction",
        paragraphs: [
          "« Du 18 au 22 janvier 2027, j'ai fait mon stage d'observation dans une pharmacie de mon quartier. J'ai choisi ce lieu parce que je m'intéresse à la santé et que je ne connaissais que le comptoir. Je voulais savoir ce qui se passe derrière. Je vais d'abord présenter la pharmacie, puis raconter ma semaine et décrire le métier de préparatrice. Je terminerai par ce que ce stage m'a appris. »",
        ],
      },
      {
        heading: "Exemple de conclusion",
        paragraphs: [
          "« Avant ce stage, je pensais qu'une pharmacie servait surtout à vendre des médicaments. J'ai vu qu'une grande partie du travail consiste à vérifier les ordonnances et à rassurer les gens. J'ai aimé le contact avec les clients, moins le rangement des livraisons. Je ne sais pas encore si je ferai ce métier, mais je sais que je veux travailler avec des gens. »",
          "Ces exemples montrent le ton. Écris les tiens avec ce que tu as vraiment vécu.",
        ],
      },
      {
        heading: "Présenter ton stage à l'oral du brevet 2027",
        list: [
          "Le stage peut servir de sujet pour l'oral du brevet, sans que ce soit obligatoire.",
          "Seul, tu parles environ 5 minutes, puis le jury te pose des questions pendant une dizaine de minutes.",
          "L'oral est noté sur 20 : 8 points pour la façon de t'exprimer, 12 points pour la maîtrise du sujet. Son coefficient est de 2.",
          "La date est fixée par ton collège, entre le 15 avril et la fin des épreuves écrites.",
          "Ne lis pas ton rapport : choisis deux moments marquants et explique ce qu'ils t'ont appris.",
        ],
      },
    ],
    faq: [
      { q: "Combien de pages pour un rapport de stage de 3e ?", a: "Aucun texte national ne fixe de longueur : c'est ton collège qui décide. S'il ne dit rien, demande à ton professeur principal avant de commencer." },
      { q: "Le rapport de stage de 3e est-il noté au brevet ?", a: "Non. Le rapport est demandé par le collège. Au brevet, c'est l'oral qui est noté, si tu choisis d'y présenter ton stage." },
      { q: "Que dire si on n'a rien fait pendant le stage ?", a: "Raconte ce que tu as observé : comment les gens s'organisent, ce qui t'a surpris, un métier que tu as questionné. Un stage d'observation sert d'abord à regarder." },
      { q: "Peut-on mettre des photos dans son rapport ?", a: "Oui, avec l'accord du lieu et des personnes visibles sur les photos." },
    ],
    sources: [
      { label: "Séquences d'observation : circulaire du 21 novembre 2025 (Bulletin officiel)", url: "https://www.education.gouv.fr/bo/2025/Hebdo47/MENE2517062C" },
      { label: "Épreuves du brevet à partir de 2027 (Bulletin officiel)", url: "https://www.education.gouv.fr/bo/2026/Hebdo4/MENE2623228N" },
    ],
  },
  {
    slug: "mon-master-alternance",
    title: "Mon Master 2027 en alternance : dates, vœux et contrat",
    metaDescription:
      "Mon Master 2027 : candidatures du 8 février au 23 mars, réponses en alternance le 6 mai. Nombre de vœux, placement en recherche de contrat et quand trouver ton entreprise.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["bts-bachelor-master-alternance", "quand-chercher-son-alternance", "stage-de-fin-d-etudes", "parcoursup-alternance"],
    intro: [
      "Pour un master en 2027, tu déposes tes candidatures sur Mon Master du 8 février au 23 mars. En alternance, tu as 15 vœux de plus, et tu n'as pas besoin d'une entreprise pour candidater. Par contre, il t'en faudra une ensuite pour avoir ta place : cherche-la dès maintenant.",
    ],
    sections: [
      {
        heading: "Le calendrier Mon Master 2027",
        table: {
          headers: ["Date", "Étape"],
          rows: [
            ["1er février", "Les formations sont en ligne et tu peux créer ton dossier"],
            ["Du 8 février au 23 mars", "Dépôt des candidatures"],
            ["À partir du 27 mars", "Les établissements examinent les dossiers"],
            ["6 mai", "Alternance : placement en recherche de contrat ou refus"],
            ["Du 3 au 14 juin", "Phase principale d'admission"],
            ["10 juin", "Premières propositions d'admission en alternance"],
            ["Du 17 au 23 juin", "Phase complémentaire : nouvelles candidatures et classement de tes vœux"],
            ["Du 9 au 15 juillet", "Admissions de la phase complémentaire"],
            ["Du 16 juillet au 29 août", "Gestion des désistements"],
          ],
        },
      },
      {
        heading: "Comment marche l'alternance sur Mon Master",
        list: [
          "Tu peux faire 15 vœux hors alternance et 15 vœux en alternance. En phase complémentaire, c'est 10 et 10.",
          "Le 6 mai, si ton dossier convient, tu es « placé en recherche de contrat ». Ce n'est pas encore une admission.",
          "Tu déposes sur la plateforme ton contrat, ou un certificat d'engagement avec l'employeur délivré par le CFA.",
          "L'établissement a 8 jours pour l'examiner. S'il le refuse, tu peux en déposer un autre.",
          "Une fois le contrat validé, tu peux recevoir une proposition d'admission, selon ton classement et les places.",
        ],
      },
      {
        heading: "Quand chercher ton entreprise",
        paragraphs: [
          "Entre le 6 mai et le 10 juin, il n'y a que cinq semaines. Si tu commences à chercher à ce moment-là, c'est très court. Mieux vaut candidater auprès des entreprises en parallèle de tes vœux.",
        ],
        table: {
          headers: ["Période", "À faire"],
          rows: [
            ["Janvier", "Liste les masters visés, leur rythme d'alternance et les entreprises de ton secteur"],
            ["Février et mars", "Dépose tes vœux et envoie tes premières candidatures aux entreprises"],
            ["Avril", "Relance, passe des entretiens, demande aux CFA leurs entreprises partenaires"],
            ["Mai", "Dès le placement en recherche de contrat, utilise l'attestation de la plateforme pour rassurer l'employeur"],
            ["Juin à août", "Continue : tu gardes tes placements en phase complémentaire si tu classes bien tes vœux du 17 au 23 juin"],
          ],
        },
        list: [
          "Regarde [les offres d'alternance par ville et par métier](/alternance).",
          "Pour t'organiser, voir [quand chercher son alternance](/guides/quand-chercher-son-alternance).",
        ],
      },
      {
        heading: "Quoi dire à une entreprise avant d'avoir la réponse",
        paragraphs: [
          "« Je candidate en master [nom] en alternance pour septembre 2027. Les réponses des universités tombent le 6 mai. Le rythme prévu est de [rythme]. Je cherche dès maintenant l'entreprise avec laquelle signer. » C'est clair, et le recruteur sait à quoi s'attendre.",
        ],
      },
      {
        heading: "Les erreurs à éviter",
        list: [
          "Ne faire que des vœux en alternance : garde aussi des masters classiques.",
          "Croire que le placement en recherche de contrat est une admission.",
          "Oublier de classer tes vœux du 17 au 23 juin si tu n'as pas encore de contrat.",
          "Oublier les masters qui recrutent hors de la plateforme, surtout dans les écoles de commerce et les écoles privées.",
          "Signer avant d'avoir vérifié que les missions correspondent au master.",
        ],
      },
    ],
    faq: [
      { q: "Quand ouvre Mon Master 2027 ?", a: "Les formations sont publiées le 1er février 2027. Les candidatures se déposent du 8 février au 23 mars inclus." },
      { q: "Faut-il une entreprise pour candidater en alternance ?", a: "Non, pas pour candidater sur Mon Master. Mais il faut un contrat ou un certificat d'engagement validé par l'établissement pour recevoir une proposition d'admission." },
      { q: "Combien de vœux sur Mon Master en 2027 ?", a: "15 vœux hors alternance et 15 vœux en alternance en phase principale, puis 10 et 10 en phase complémentaire." },
      { q: "Quand a-t-on les réponses pour un master en alternance ?", a: "Le 6 mai 2027 : tu es placé en recherche de contrat ou refusé. Les propositions d'admission arrivent à partir du 10 juin." },
    ],
    sources: [
      { label: "Mon Master 2027 : le calendrier (service-public.gouv.fr)", url: "https://www.service-public.gouv.fr/particuliers/actualites/A17987" },
      { label: "L'admission en alternance (Mon Master)", url: "https://information.monmaster.gouv.fr/admission-en-alternance" },
      { label: "Candidater : questions fréquentes (Mon Master)", url: "https://information.monmaster.gouv.fr/faq/candidater" },
      { label: "Étudier en alternance : questions fréquentes (Mon Master)", url: "https://information.monmaster.gouv.fr/faq/etudier-en-alternance" },
    ],
  },
  {
    slug: "lettre-de-motivation-parcoursup",
    title: "Lettre de motivation Parcoursup 2027 : règles et exemples",
    metaDescription:
      "Parcoursup 2027 : la lettre n'est plus demandée partout. 1 500 caractères au maximum, avant le 1er avril. Le plan, des exemples BTS, BUT et licence, et les erreurs à éviter.",
    publishedAt: "2026-12-25",
    updatedAt: "2026-12-25",
    related: ["parcoursup-alternance", "bts-bachelor-master-alternance", "choisir-son-ecole-en-alternance", "quand-chercher-son-alternance"],
    intro: [
      "En 2027, seules les formations qui le justifient peuvent te demander une lettre de motivation sur Parcoursup. Quand elle est demandée, elle est obligatoire pour ce vœu, elle fait 1 500 caractères au maximum et tu as jusqu'au 1er avril 2027 pour la remplir. D'après la présentation officielle, elle n'est demandée que si la formation la lit pour chaque dossier : elle mérite donc du soin.",
    ],
    sections: [
      {
        heading: "Les règles en 2027",
        list: [
          "1 500 caractères au maximum : environ 200 à 250 mots. Les instituts infirmiers peuvent aller jusqu'à 4 500, et quelques classes prépa demandent aussi un texte plus long.",
          "Pas de nom, pas de prénom, pas d'en-tête ni de date : les dossiers sont anonymes.",
          "Une lettre par vœu, seulement quand la formation la demande.",
          "Parcoursup déconseille d'utiliser une intelligence artificielle : les formateurs reconnaissent ce type de texte et attendent une parole personnelle.",
        ],
        table: {
          headers: ["Date", "Étape"],
          rows: [
            ["18 janvier 2027", "Ouverture des inscriptions et des vœux"],
            ["11 mars 2027", "Dernier jour pour formuler tes vœux, hors apprentissage"],
            ["1er avril 2027", "Dossier complet, lettres comprises, et vœux confirmés"],
            ["1er juin 2027", "Début des réponses"],
          ],
        },
      },
      {
        heading: "Le plan en 4 parties",
        list: [
          "Pourquoi cette formation : cite un cours, un projet ou un stage lu sur sa fiche Parcoursup.",
          "Ce que tu as déjà fait pour la connaître : portes ouvertes, discussion avec un étudiant, stage.",
          "Tes atouts, chacun avec une preuve : un projet, une matière, un engagement.",
          "La suite : ce que tu veux faire après, même si ce n'est pas encore précis.",
        ],
      },
      {
        heading: "Exemple pour un BTS",
        paragraphs: [
          "« Le BTS MCO m'intéresse parce qu'il mêle cours et présence en entreprise. À la journée portes ouvertes, une étudiante m'a montré le plan d'action commerciale qu'elle avait préparé pour son magasin : c'est ce type de projet concret que je cherche.",
          "En seconde, j'ai fait mon stage dans une boutique de sport. J'ai aidé à refaire la vitrine et j'ai vu l'effet sur les ventes du week-end. En STMG, je suis à l'aise en mercatique et j'ai appris à présenter mon travail à l'oral.",
          "Depuis deux ans, je tiens la buvette de mon club : je gère la caisse et le stock. Après le BTS, j'aimerais continuer en licence professionnelle, puis diriger un point de vente. »",
        ],
      },
      {
        heading: "Exemple pour un BUT",
        paragraphs: [
          "« J'ai choisi le BUT Informatique pour ses projets en équipe et ses stages. J'ai lu le programme et la partie bases de données m'attire particulièrement.",
          "En spécialité NSI, j'ai créé avec deux camarades un petit site qui gère les prêts de livres du CDI. J'ai surtout compris qu'il fallait écouter les documentalistes avant de coder. Mes notes en mathématiques ont progressé cette année parce que je refais les exercices ratés.",
          "Je suis prêt à un rythme soutenu. Je voudrais faire ma troisième année en alternance, puis devenir développeur. »",
        ],
      },
      {
        heading: "Exemple pour une licence",
        paragraphs: [
          "« Je souhaite étudier la psychologie pour comprendre comment on apprend. J'ai assisté à un cours ouvert de première année et j'ai vu la place des statistiques : cela ne me fait pas peur, car j'ai gardé les mathématiques complémentaires.",
          "En SES, j'ai travaillé sur les inégalités à l'école et lu plusieurs articles sur la mémoire. J'aide aussi des élèves de 6e aux devoirs une fois par semaine, ce qui m'a appris à reformuler.",
          "Je sais que la licence demande de l'autonomie. Je vise un master et le métier de psychologue de l'Éducation nationale. »",
          "Ces textes sont inventés pour te montrer le ton. Ne les recopie pas : ton dossier doit raconter ta vraie expérience.",
        ],
      },
      {
        heading: "Les erreurs à éviter",
        list: [
          "Écrire la même lettre pour toutes les formations.",
          "Commencer par « Depuis toujours, je suis passionné par… ».",
          "Lister des qualités sans exemple.",
          "Recopier la présentation de l'école.",
          "Laisser ton nom dans le texte.",
          "Attendre le 1er avril : écris ton brouillon hors du site et fais-le relire par ton professeur principal.",
        ],
        paragraphs: ["Tu vises une formation en apprentissage ? Il te faudra aussi un contrat : voir [Parcoursup et alternance](/guides/parcoursup-alternance)."],
      },
    ],
    faq: [
      { q: "La lettre de motivation est-elle obligatoire sur Parcoursup en 2027 ?", a: "Seulement pour les formations qui la demandent. En 2027, cette demande est limitée à celles qui la justifient. La fiche de la formation te dit si elle est attendue." },
      { q: "Combien de caractères pour la lettre Parcoursup ?", a: "1 500 caractères au maximum, soit environ 200 à 250 mots. Les instituts infirmiers peuvent demander jusqu'à 4 500 caractères." },
      { q: "Jusqu'à quand peut-on écrire sa lettre Parcoursup ?", a: "Jusqu'au 1er avril 2027, 23 h 59, en même temps que la confirmation des vœux." },
      { q: "Faut-il mettre son nom dans la lettre Parcoursup ?", a: "Non. Le dossier est anonyme : n'écris ni ton nom, ni ton prénom." },
      { q: "Peut-on utiliser ChatGPT pour sa lettre Parcoursup ?", a: "Parcoursup le déconseille : les formateurs connaissent ce type de texte et attendent une expression personnelle. Écris avec tes mots, puis fais relire par un proche ou un professeur." },
    ],
    sources: [
      { label: "Compléter son dossier : questions fréquentes (Parcoursup)", url: "https://www.parcoursup.gouv.fr/faq/thematiques/fonctionnement-de-parcoursup/completer-son-dossier" },
      { label: "Nos conseils pour compléter votre dossier (Parcoursup)", url: "https://www.parcoursup.gouv.fr/candidater-sur-parcoursup/nos-conseils-pour-completer-votre-dossier-et-confirmer-vos-voeux-1631" },
      { label: "Parcoursup 2027 : ce qui change (ministère de l'Éducation nationale)", url: "https://www.education.gouv.fr/parcoursup-2027-une-session-plus-transparente-et-plus-lisible-s-ouvre-le-17-decembre-507411" },
      { label: "Calendrier 2027 (Parcoursup)", url: "https://www.parcoursup.gouv.fr/calendrier" },
      { label: "Rédiger une lettre de motivation, fiche élève (Parcoursup)", url: "https://www.parcoursup.gouv.fr/sites/default/files/database/documents/2025-12/fiche-l-ve---r-diger-la-lettre-de-motivation-859_0.pdf" },
    ],
  },
];
