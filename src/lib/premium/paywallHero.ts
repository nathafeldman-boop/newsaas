import type { PublicTestimonial } from "@/lib/reviews/publicStats";


// Avis de membres qui ont trouvé grâce à Stageio et l'ont dit à Nathan (27/11),
// 5 étoiles. Affichés en premier sur le paywall.
// 2/12 : Maxime, Elina, Marion et Marius (messages à Nathan). Nom de famille
// réduit à l'initiale.
export const FEATURED_REVIEWS: PublicTestimonial[] = [
  { author: "Maxime É.", rating: 5, quote: "J'ai eu 2 réponses positives en 24 heures.", via: "message à l'équipe" },
  { author: "Elina B.", rating: 5, quote: "Après 6 mois de chômage, j'ai décroché mon CDI en 4 jours.", via: "message à l'équipe" },
  { author: "Marion", rating: 5, quote: "J'ai trouvé mon alternance en 3 jours, c'est incroyable.", via: "message à l'équipe" },
  { author: "Marius", rating: 5, quote: "J'ai eu mon stage de 3e en 2 jours, et en plus c'est à côté de chez moi !", via: "message à l'équipe" },
  { author: "Imran", rating: 5, quote: "Incroyable, j'ai trouvé mon alternance en une semaine.", via: "message à l'équipe" },
  { author: "Léa", rating: 5, quote: "Dingue, j'ai eu mes premiers entretiens en 24 heures.", via: "message à l'équipe" },
  { author: "Fatoumata", rating: 5, quote: "C'est trop bien : j'ai trouvé mon alternance en 2 semaines.", via: "message à l'équipe" },
];
