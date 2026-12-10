import { CV_COLORS, type CvDesign } from "@/lib/tools/cvDesigns";
import type { CvInput } from "@/lib/tools/cv";

// Exemples de CV montrés dans l'onboarding (10/12, Nathan : « génère des CV
// de personnes imaginaires […] il choisit la template »). Personnes
// inventées, présentées comme des exemples à l'écran : ce ne sont ni des
// utilisateurs ni des avis. Chaque exemple montre une mise en page et une
// couleur ; l'étudiant choisit, puis remplit le sien (/cv/modeles).

const hex = (id: string) => CV_COLORS.find((c) => c.id === id)?.hex ?? CV_COLORS[0].hex;

export type CvExample = { id: string; label: string; design: CvDesign; cv: CvInput };

export const CV_EXAMPLES: CvExample[] = [
  {
    id: "moderne-vert",
    label: "Moderne",
    design: { layout: "moderne", color: hex("vert") },
    cv: {
      contract: "alternance",
      firstName: "Inès",
      lastName: "Moreau",
      headline: "Alternance BTS MCO · Vendeuse conseil · Septembre 2027",
      city: "Lyon",
      phone: "06 00 00 00 00",
      email: "ines.moreau@exemple.fr",
      link: "",
      summary: "En BTS MCO, je cherche une alternance en magasin pour conseiller les clients et suivre les ventes du rayon.",
      availability: "Rythme 2 jours école / 3 jours entreprise",
      education: [{ dates: "2027-2029", title: "BTS Management Commercial Opérationnel", place: "Lycée La Martinière, Lyon", details: "" }],
      experience: [{ dates: "Été 2026", title: "Vendeuse saisonnière", place: "Boutique de prêt-à-porter, Lyon", details: "Accueil, encaissement, mise en rayon" }],
      skills: "Accueil client, encaissement, merchandising, Excel",
      qualities: "Souriante, organisée, à l'écoute",
      languages: "Anglais : B1",
      interests: "Danse, photographie",
    },
  },
  {
    id: "classique-marine",
    label: "Classique",
    design: { layout: "classique", color: hex("marine") },
    cv: {
      contract: "stage",
      firstName: "Lucas",
      lastName: "Garnier",
      headline: "Stage développeur web · 6 mois · Février 2027",
      city: "Nantes",
      phone: "06 00 00 00 00",
      email: "lucas.garnier@exemple.fr",
      link: "github.com/exemple",
      summary: "Étudiant en BUT informatique, je cherche un stage pour développer des applications web en équipe.",
      availability: "Du 1er février au 31 juillet 2027",
      education: [{ dates: "2024-2027", title: "BUT Informatique", place: "IUT de Nantes", details: "" }],
      experience: [{ dates: "2026", title: "Projet tutoré", place: "IUT de Nantes", details: "Site de réservation en React et Node.js" }],
      skills: "JavaScript, React, Node.js, SQL, Git",
      qualities: "Curieux, rigoureux",
      languages: "Anglais : B2",
      interests: "Jeux vidéo, course à pied",
    },
  },
  {
    id: "elegant-bordeaux",
    label: "Élégant",
    design: { layout: "elegant", color: hex("bordeaux") },
    cv: {
      contract: "alternance",
      firstName: "Sarah",
      lastName: "Benali",
      headline: "Alternance assistante RH · Bachelor RH · Septembre 2027",
      city: "Lille",
      phone: "06 00 00 00 00",
      email: "sarah.benali@exemple.fr",
      link: "",
      summary: "En bachelor ressources humaines, je souhaite participer au recrutement et à l'administration du personnel.",
      availability: "Rythme 1 semaine école / 3 semaines entreprise",
      education: [{ dates: "2026-2027", title: "Bachelor Ressources humaines", place: "École de commerce, Lille", details: "" }],
      experience: [{ dates: "2025", title: "Stage assistante administrative", place: "Agence d'intérim, Lille", details: "Dossiers du personnel, planning des entretiens" }],
      skills: "Recrutement, paie (bases), Excel, Word",
      qualities: "Discrète, organisée, aimable",
      languages: "Anglais : B2, arabe : courant",
      interests: "Bénévolat, lecture",
    },
  },
  {
    id: "impact-anthracite",
    label: "Impact",
    design: { layout: "impact", color: hex("anthracite") },
    cv: {
      contract: "alternance",
      firstName: "Hugo",
      lastName: "Lefèvre",
      headline: "Alternance commercial B2B · Bachelor commerce · Septembre 2027",
      city: "Bordeaux",
      phone: "06 00 00 00 00",
      email: "hugo.lefevre@exemple.fr",
      link: "",
      summary: "Je veux apprendre la prospection et la négociation auprès des entreprises, avec des objectifs chiffrés.",
      availability: "Rythme 2 jours école / 3 jours entreprise",
      education: [{ dates: "2026-2027", title: "Bachelor Business développement", place: "École de commerce, Bordeaux", details: "" }],
      experience: [{ dates: "2025-2026", title: "Équipier polyvalent", place: "Restauration rapide, Bordeaux", details: "Prise de commande, gestion du rush" }],
      skills: "Prospection téléphonique, CRM, négociation",
      qualities: "Persévérant, à l'aise à l'oral",
      languages: "Anglais : B1, espagnol : A2",
      interests: "Football, basket",
    },
  },
];

/** Clé du modèle choisi dans l'onboarding : /cv/modeles l'ouvre avec ce modèle s'il n'y a pas encore de brouillon. */
export const CV_DESIGN_PREF_KEY = "stageio-cv-design";
