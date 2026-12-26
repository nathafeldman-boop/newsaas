import type { Guide } from "@/lib/guides/guidesData";

// Guides écrits à partir de vraies questions (26/12) : requêtes tapées dans
// Google et blocages les plus cités par les candidats. Une page seulement
// quand aucun guide ne répondait déjà. Règles vérifiées le 26/12/2026 sur les
// pages citées dans « sources ».
export const QUESTIONS_GUIDES: Guide[] = [
  {
    slug: "pas-de-reponse-candidature",
    title: "Pas de réponse à mes candidatures : pourquoi, et quoi faire",
    metaDescription:
      "Tu postules et personne ne répond ? Les délais normaux, les 5 causes les plus fréquentes, comment trouver la tienne et un plan simple pour les 7 prochains jours.",
    publishedAt: "2026-12-26",
    updatedAt: "2026-12-26",
    related: ["relancer-candidature", "je-ne-trouve-pas-d-alternance", "candidature-spontanee-alternance", "cv-alternance"],
    intro: [
      "Le silence ne veut pas toujours dire non. En France, un recrutement prend en moyenne 39 jours et huit entretiens, selon une enquête citée par France Travail. Attends une semaine, relance une fois, puis regarde ce qui bloque : l'annonce, ton CV, ou ta façon de postuler.",
    ],
    sections: [
      {
        heading: "Combien de temps attendre une réponse ?",
        table: {
          headers: ["Depuis ton envoi", "Ce que tu fais"],
          rows: [
            ["Moins d'une semaine", "Rien : c'est trop tôt pour t'inquiéter"],
            ["7 à 10 jours ouvrés", "Une relance courte, par mail ou par téléphone"],
            ["Une semaine après la relance", "Une deuxième et dernière relance, si le poste te plaît vraiment"],
            ["Ensuite", "Classe la candidature et passe à la suivante"],
          ],
        },
        paragraphs: [
          "Les délais changent selon le secteur. La même enquête compte 13 à 24 jours dans le soin et la santé, et autour de 50 jours dans l'informatique et l'enseignement.",
          "Aucune loi n'oblige un employeur privé à répondre à une candidature. C'est désagréable, mais ce silence ne dit rien de ta valeur.",
        ],
      },
      {
        heading: "Les 5 causes les plus fréquentes",
        list: [
          "L'annonce est ancienne : le poste est peut-être déjà pris. Regarde la date avant d'écrire.",
          "L'annonce vient d'une école : tu reçois un dossier d'inscription, ou rien du tout. C'est très courant en alternance : [notre étude sur ces annonces](/etudes/annonces-alternance-ecoles).",
          "Ton CV ne parle pas du poste : le métier visé n'est pas écrit en haut, ou les mots de l'annonce n'y sont pas.",
          "Il manque une information pratique : tes dates, ton rythme, ta ville, ton permis, un numéro de téléphone qui marche.",
          "Ton message est le même pour tout le monde : le recruteur ne voit pas pourquoi tu écris à son entreprise.",
        ],
      },
      {
        heading: "Trouve ta cause",
        table: {
          headers: ["Ce qui t'arrive", "Ce qu'il faut changer en premier"],
          rows: [
            ["Aucune réponse, même négative", "Le CV, et le choix des annonces (récentes, vrai employeur)"],
            ["Des refus rapides", "Le niveau ou le diplôme demandé : vise des postes plus proches de ton profil"],
            ["Des réponses d'écoles seulement", "Le type d'annonce : écris directement aux entreprises"],
            ["Des entretiens, puis plus rien", "L'entretien et le mail de remerciement, pas le CV"],
          ],
        },
      },
      {
        heading: "Ton plan pour les 7 prochains jours",
        list: [
          "Jour 1 : écris le nom du métier visé tout en haut de ton CV, puis tes dates et ta ville.",
          "Jour 2 : relis ton CV avec une annonce à côté. Ce que tu sais faire et qu'elle demande doit se voir tout de suite.",
          "Jour 3 : relance toutes les candidatures de plus de 7 jours ouvrés.",
          "Jours 4 et 5 : réponds à 5 annonces publiées cette semaine, avec deux phrases écrites pour chaque entreprise.",
          "Jour 6 : envoie 5 candidatures spontanées à des entreprises proches de chez toi.",
          "Jour 7 : fais relire ton CV par quelqu'un qui te dira la vérité (prof, conseiller, ami).",
        ],
        paragraphs: [
          "Change une chose à la fois et note tes envois : tu sauras ce qui fait revenir les réponses.",
        ],
      },
      {
        heading: "Un message de relance à copier",
        paragraphs: [
          "Objet : Ma candidature au poste de [métier] – [Prénom Nom]",
          "Bonjour, je vous ai écrit le [date] pour le poste de [métier]. Il m'intéresse toujours, surtout pour [une raison précise]. Je suis disponible à partir du [date] et je peux vous appeler ou passer vous voir. Est-ce que le poste est encore ouvert ?",
          "Plus d'exemples dans [comment relancer une candidature](/guides/relancer-candidature).",
        ],
      },
    ],
    faq: [
      {
        q: "Une entreprise est-elle obligée de répondre à une candidature ?",
        a: "Non. Aucune loi n'oblige un employeur privé à répondre à chaque candidature. Tu peux relancer une ou deux fois, puis passer à autre chose.",
      },
      {
        q: "Est-ce que pas de réponse veut dire non ?",
        a: "Pas forcément. Dans les premières semaines, le recrutement est souvent encore en cours. Après deux relances sans retour, considère que c'est non et concentre-toi sur les annonces récentes.",
      },
      {
        q: "Faut-il postuler à plus d'offres ou mieux postuler ?",
        a: "Si tu n'as aucune réponse, améliore d'abord : envoyer plus souvent le même CV donne le même résultat. Quand les réponses arrivent, augmente le nombre.",
      },
    ],
    sources: [
      { label: "Délais de recrutement en France, entretien avec Tellent (France Travail)", url: "https://www.francetravail.org/accueil/actualites/2025/les-entreprises-ont-tout-a-gagner-a-reduire-leurs-delais-de-recrutement-pour-attirer-les-talents-paul-baratte-directeur-marketin.html?type=article" },
      { label: "Absence de réponse aux candidatures, question n° 95087 (Assemblée nationale)", url: "https://questions.assemblee-nationale.fr/q14/14-95087QE.htm" },
    ],
  },
  {
    slug: "stage-sans-etre-etudiant",
    title: "Faire un stage sans être étudiant : est-ce possible ?",
    metaDescription:
      "Sans école, pas de convention de stage. Mais l'immersion professionnelle (PMSMP) permet de tester un métier jusqu'à 1 mois. Qui y a droit, comment faire, et les autres solutions.",
    publishedAt: "2026-12-26",
    updatedAt: "2026-12-26",
    related: ["stage-decouverte", "convention-de-stage", "annee-de-cesure", "trouver-une-alternance"],
    intro: [
      "Non, tu ne peux pas faire un stage classique si tu n'es inscrit dans aucune formation : il faut une convention signée par une école. Mais il existe une solution officielle pour tester un métier : l'immersion professionnelle, appelée PMSMP. Elle dure jusqu'à 1 mois.",
    ],
    sections: [
      {
        heading: "Pourquoi une école est obligatoire pour un stage",
        paragraphs: [
          "La loi rattache le stage à une formation. Celle-ci doit compter au moins 200 heures de cours par an, dont 50 heures en présence des étudiants. L'école, l'entreprise et toi signez une convention.",
          "Une entreprise qui te prend « en stage » sans convention te fait travailler sans contrat : tu n'es ni payé normalement, ni bien protégé en cas d'accident. Refuse, et propose une immersion ou un CDD court.",
        ],
      },
      {
        heading: "La solution : l'immersion professionnelle (PMSMP)",
        list: [
          "À quoi ça sert : découvrir un métier, confirmer un projet ou commencer un recrutement.",
          "Durée : 1 mois maximum, en continu ou en plusieurs fois. Renouvelable une fois si l'objectif n'est pas atteint.",
          "Salaire : aucun versé par l'entreprise, sauf si elle choisit de te donner une gratification. Si tu touches le chômage, ton allocation continue.",
          "Pour qui : toute personne accompagnée par un organisme qui peut la prescrire. Tu n'as pas besoin d'être inscrit à France Travail si c'est une Mission locale qui te suit.",
          "Papier obligatoire : une convention signée avant le premier jour.",
        ],
      },
      {
        heading: "Comment faire, étape par étape",
        list: [
          "Choisis un métier et repère 5 à 10 entreprises près de chez toi.",
          "Contacte ton conseiller. Entre 16 et 25 ans : la Mission locale. Sinon : France Travail, ou Cap emploi si tu es en situation de handicap.",
          "Demande à l'entreprise si elle peut t'accueillir « en immersion professionnelle » quelques jours.",
          "Fais signer la convention par toutes les parties, puis commence.",
          "À la fin, demande un avis écrit : il servira pour ton CV et ta prochaine candidature.",
        ],
      },
      {
        heading: "Quelle solution selon ta situation",
        table: {
          headers: ["Ta situation", "La solution la plus simple"],
          rows: [
            ["Tu cherches un emploi", "Immersion professionnelle avec France Travail"],
            ["Tu as 16 à 25 ans, sans école ni emploi", "Immersion avec la Mission locale, ou service civique"],
            ["Tu es salarié et tu veux changer de métier", "Immersion pendant ton contrat, avec l'accord de ton employeur"],
            ["Tu es en année de césure", "Stage possible si tu restes inscrit dans ton école"],
            ["Tu veux un diplôme et un salaire", "Alternance"],
          ],
        },
      },
      {
        heading: "Les conventions de stage vendues en ligne",
        paragraphs: [
          "Des sites proposent une inscription rapide pour obtenir une convention. Vérifie qu'il y a une vraie formation derrière : au moins 200 heures par an, un programme, un référent. Sans cela, le stage peut être requalifié en contrat de travail, et tu auras payé pour rien.",
        ],
      },
    ],
    faq: [
      {
        q: "Peut-on faire un stage sans convention ?",
        a: "Non. Un stage donne toujours lieu à une convention signée par l'établissement d'enseignement, l'entreprise et toi. Sans école, regarde plutôt l'immersion professionnelle.",
      },
      {
        q: "Combien de temps dure une immersion professionnelle ?",
        a: "1 mois au maximum pour chaque immersion. Avec la même entreprise, tu peux signer deux conventions au plus, avec des objectifs différents, dans la limite de 60 jours sur 12 mois.",
      },
      {
        q: "Est-ce qu'on est payé pendant une PMSMP ?",
        a: "L'entreprise n'est pas obligée de te payer. Tu gardes ta situation : ton allocation si tu es au chômage, ton salaire si l'immersion se fait dans le cadre de ton contrat de travail.",
      },
    ],
    sources: [
      { label: "Période de mise en situation en milieu professionnel (service-public.gouv.fr)", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F14102" },
      { label: "Qui peut bénéficier d'une immersion (Immersion Facilitée)", url: "https://aide.immersion-facile.beta.gouv.fr/fr/article/qui-peut-beneficier-dune-immersion-professionnelle-pmsmp-jz1af4" },
      { label: "Réaliser une immersion professionnelle (France Travail)", url: "https://www.francetravail.fr/candidat/votre-projet-professionnel/definir-votre-projet-professionn/realiser-une-immersion-professio.html" },
      { label: "Accueil d'un stagiaire : les obligations (economie.gouv.fr)", url: "https://www.economie.gouv.fr/entreprises/gerer-ses-ressources-humaines-et-ses-salaries/accueil-dun-stagiaire-quelles-sont-vos" },
    ],
  },
  {
    slug: "stage-gendarmerie-police",
    title: "Stage en gendarmerie ou dans la police (3e, seconde) : comment faire",
    metaDescription:
      "Oui, on peut faire son stage de 3e ou de seconde en gendarmerie. Où postuler (1élève1stage), quels papiers préparer, exemples de dates 2027, et la démarche pour la police.",
    publishedAt: "2026-12-26",
    updatedAt: "2026-12-26",
    related: ["stage-de-3e", "stage-de-seconde", "lettre-de-motivation-stage-3e", "pas-de-stage-de-3e"],
    intro: [
      "Oui, tu peux faire ton stage de 3e ou de seconde en gendarmerie. Les places sont publiées sur la plateforme officielle 1élève1stage, souvent sous forme de sessions en groupe. Pour la police, il faut écrire directement au service qui t'intéresse. Dans les deux cas, il y a peu de places : demande tôt.",
    ],
    sections: [
      {
        heading: "En gendarmerie : où postuler",
        list: [
          "Cherche « gendarmerie » sur 1élève1stage, la plateforme de l'Éducation nationale, et regarde les offres de ton département.",
          "Rien près de chez toi ? Contacte le centre d'information et de recrutement (CIR) de ta région, ou la brigade la plus proche : ils te diront qui s'occupe des stages.",
          "Selon le département, les stages existent pour la 3e, pour la seconde, ou pour les deux.",
        ],
      },
      {
        heading: "Exemples de sessions publiées pour 2027",
        table: {
          headers: ["Lieu", "Niveau", "Dates"],
          rows: [
            ["Vesoul", "3e", "13 au 15 janvier, 10 au 12 février, 10 au 12 mars 2027"],
            ["Orléans", "3e", "Semaine du 15 au 19 février 2027"],
            ["Guéret", "Seconde", "14 au 25 juin 2027"],
          ],
        },
        paragraphs: [
          "Dates relevées le 26 décembre 2026 : vérifie qu'il reste des places. Elles ne tombent pas toujours en même temps que ton stage au collège. Demande à ton professeur principal si c'est accepté, et comment compléter si la session dure moins de 5 jours.",
        ],
      },
      {
        heading: "Dans la police nationale",
        list: [
          "Envoie une candidature au service qui t'intéresse, par exemple le commissariat de ta ville.",
          "Écris à plusieurs services : les demandes sont nombreuses et les places limitées.",
          "Pense aussi aux métiers de soutien : administratif, informatique, communication, technique.",
          "Une convention signée avec ton établissement est obligatoire.",
        ],
      },
      {
        heading: "Les papiers à préparer",
        list: [
          "Une lettre de motivation avec ton établissement, ta classe, les dates exactes et ce qui t'attire.",
          "Un CV simple, même sans expérience.",
          "Une copie de ta pièce d'identité : elle est souvent demandée pour entrer dans une caserne.",
          "La convention de stage de ton collège ou de ton lycée.",
          "Parfois un questionnaire de santé ou un certificat médical, s'il y a des activités sportives.",
        ],
      },
      {
        heading: "Un modèle de message",
        paragraphs: [
          "Objet : Demande de stage d'observation – classe de [3e ou seconde] – du [date] au [date]",
          "Madame, Monsieur, je suis élève de [classe] au [collège ou lycée] de [ville]. Je cherche un stage d'observation du [date] au [date]. J'aimerais découvrir le travail de vos équipes, surtout [une spécialité ou une mission]. Mon établissement fournit la convention. Pouvez-vous me dire si vous accueillez des élèves, et à qui envoyer mon dossier ?",
          "[Prénom Nom] – [téléphone d'un parent] – [mail]",
        ],
      },
      {
        heading: "Si c'est complet",
        paragraphs: [
          "Regarde les métiers proches : pompiers, police municipale, tribunal, cabinet d'avocat, sécurité civile. Certains services s'associent. En Gironde par exemple, les pompiers et la gendarmerie accueillent ensemble des élèves de seconde en juin 2027.",
          "Toutes les pistes : [où faire son stage de 3e](/guides/entreprises-stage-de-3e).",
        ],
      },
    ],
    faq: [
      {
        q: "Que fait-on pendant un stage de 3e en gendarmerie ?",
        a: "Tu observes. Les sessions présentent les métiers, les unités et les spécialités, souvent en groupe. Tu ne pars pas en intervention comme un gendarme.",
      },
      {
        q: "Quand faut-il demander son stage en gendarmerie ?",
        a: "Dès que tu connais tes dates. Les stages sont très demandés et les sessions comptent souvent moins de 20 places.",
      },
      {
        q: "Le stage en gendarmerie est-il payé ?",
        a: "Non, un stage d'observation n'est pas rémunéré. Le repas de midi peut être à ta charge : regarde l'offre.",
      },
    ],
    sources: [
      { label: "1élève1stage, plateforme de l'Éducation nationale", url: "https://1eleve1stage.education.gouv.fr/offres-de-stage" },
      { label: "Convention entre l'Éducation nationale et la gendarmerie (Éduscol)", url: "https://eduscol.education.gouv.fr/sites/default/files/document/convention-dgesco-et-dggnpdf-111567.pdf" },
      { label: "Obtenir un stage dans la police nationale", url: "https://www.police-nationale.interieur.gouv.fr/dossiers/conseils-de-preparation-aux-concours-et-selections/comment-obtenir-stage-ou-apprentissage-dans-police-nationale" },
      { label: "Stages de seconde 2027 des pompiers de la Gironde", url: "https://www.pompiers33.fr/les-stages-scolaires-de-seconde" },
    ],
  },
  {
    slug: "job-dating",
    title: "Job dating : c'est quoi, et comment convaincre en 10 minutes",
    metaDescription:
      "Un job dating, c'est une série d'entretiens d'environ 10 minutes avec plusieurs recruteurs le même jour. Où en trouver, quoi apporter, un exemple de présentation et la relance.",
    publishedAt: "2026-12-26",
    updatedAt: "2026-12-26",
    related: ["se-presenter-en-entretien", "questions-a-poser-en-entretien", "entretien-alternance", "mail-de-remerciement"],
    intro: [
      "Un job dating est une série d'entretiens très courts, d'environ 10 minutes, avec plusieurs recruteurs le même jour. Le but n'est pas d'être embauché sur place : c'est d'obtenir un vrai entretien ensuite. C'est aussi un bon moyen de parler à quelqu'un quand tes candidatures en ligne restent sans réponse.",
    ],
    sections: [
      {
        heading: "Comment ça se passe",
        list: [
          "Tu t'inscris avant, ou tu fais la queue sur place, selon l'événement.",
          "Tu as environ 10 minutes par recruteur, parfois moins.",
          "Le recruteur garde ton CV et note ses impressions.",
          "Si ça passe, il te propose un entretien plus long dans les jours qui suivent.",
        ],
      },
      {
        heading: "Où trouver un job dating",
        list: [
          "Sur le site Mes événements emploi de France Travail, ouvert à tous.",
          "Dans les CFA et les écoles, surtout au printemps et avant la rentrée.",
          "Dans les mairies, les Missions locales et les chambres de commerce ou de métiers.",
          "Sur les réseaux des entreprises qui recrutent beaucoup : restauration, commerce, santé, transport.",
        ],
        paragraphs: [
          "Avant d'y aller, regarde qui organise. Si c'est une école, demande si les entreprises seront vraiment sur place.",
        ],
      },
      {
        heading: "À préparer la veille",
        list: [
          "La liste des entreprises présentes, et les 3 qui t'intéressent le plus.",
          "Deux phrases sur chacune : ce qu'elle fait et le poste que tu vises.",
          "Des CV imprimés, un par recruteur et quelques-uns en plus.",
          "Tes dates, ton rythme d'alternance et ta zone de déplacement, sans hésiter.",
          "Ta présentation, répétée à voix haute avec un chronomètre.",
        ],
      },
      {
        heading: "Ta présentation en 30 secondes : un exemple",
        paragraphs: [
          "« Bonjour, je m'appelle [prénom]. Je prépare [diplôme] et je cherche une alternance de [métier] à partir de [mois], au rythme de [jours en entreprise]. L'an dernier, j'ai [une expérience ou un projet], et j'y ai appris à [une compétence utile pour le poste]. Je viens vous voir parce que [une raison précise]. Quel profil cherchez-vous en ce moment ? »",
          "Finis par une question : le recruteur parle à son tour, et l'échange devient une vraie conversation.",
        ],
      },
      {
        heading: "Les 10 minutes, dans l'ordre",
        table: {
          headers: ["Moment", "Ce que tu fais"],
          rows: [
            ["30 secondes", "Bonjour, prénom, ce que tu cherches"],
            ["4 minutes", "Deux expériences ou projets liés au poste"],
            ["3 minutes", "Ses questions : réponds court, avec un exemple"],
            ["2 minutes", "Tes questions : missions, équipe, date de début"],
            ["30 secondes", "Demande la suite, et le nom et le mail de la personne"],
          ],
        },
      },
      {
        heading: "Après : le message du lendemain",
        paragraphs: [
          "Écris le lendemain, pendant qu'on se souvient de toi : « Bonjour [nom], merci pour notre échange d'hier au job dating de [ville]. Le poste de [métier] m'intéresse, surtout [un détail dont vous avez parlé]. Je vous renvoie mon CV et je suis disponible cette semaine pour un entretien. »",
          "D'autres modèles : [mail de remerciement après un entretien](/guides/mail-de-remerciement).",
        ],
      },
    ],
    faq: [
      {
        q: "Combien de temps dure un entretien de job dating ?",
        a: "Environ 10 minutes par recruteur, parfois un peu moins. Prépare une présentation de 30 secondes et garde du temps pour tes questions.",
      },
      {
        q: "Comment s'habiller pour un job dating ?",
        a: "Comme pour un entretien dans le métier visé : propre et simple. Une tenue correcte et confortable suffit, car tu vas souvent attendre debout.",
      },
      {
        q: "Peut-on trouver une alternance en job dating ?",
        a: "Oui, des CFA, des mairies et France Travail en organisent pour l'alternance. Viens avec ton rythme et ton calendrier : c'est la première chose qu'on te demandera.",
      },
    ],
    sources: [
      { label: "Job dating : faites mouche en 10 minutes (France Travail)", url: "https://www.francetravail.fr/candidat/vos-recherches/preparer-votre-candidature/entretien/job-dating-faites-mouche-en-10-m.html" },
      { label: "Mes événements emploi (France Travail)", url: "https://mesevenementsemploi.francetravail.fr/" },
    ],
  },
];
