import { CITY_COORDINATES } from "@/lib/seo/cityCoordinates";

// 5/12 (Nathan : « 100k impressions, fais tout ce que tu peux ») : les pages
// ville des stages scolaires sont celles qui cliquent le mieux (12 à 27 % de
// clics). Villes moyennes et préfectures en plus, pour ces pages seulement
// (les pages offres gardent cityCoordinates.ts). Centre-ville approximatif :
// les offres sont lues dans un rayon de 25 km, les entreprises autour.
export const SCHOOL_EXTRA_COORDINATES: Record<string, [number, number]> = {
  "saint-quentin": [49.85, 3.29], laon: [49.56, 3.62], soissons: [49.38, 3.32], "charleville-mezieres": [49.77, 4.72],
  "chalons-en-champagne": [48.96, 4.36], epinal: [48.17, 6.45], thionville: [49.36, 6.17], vesoul: [47.62, 6.15],
  "lons-le-saunier": [46.67, 5.55], nevers: [46.99, 3.16], montlucon: [46.34, 2.6], vichy: [46.13, 3.43],
  moulins: [46.57, 3.33], "le-puy-en-velay": [45.04, 3.88], aurillac: [44.93, 2.44], rodez: [44.35, 2.57],
  albi: [43.93, 2.15], castres: [43.61, 2.24], tarbes: [43.23, 0.08], auch: [43.65, 0.59], agen: [44.2, 0.62],
  "mont-de-marsan": [43.89, -0.5], dax: [43.71, -1.05], perigueux: [45.18, 0.72], "brive-la-gaillarde": [45.16, 1.53],
  chateauroux: [46.81, 1.69], cahors: [44.45, 1.44], carcassonne: [43.21, 2.35], narbonne: [43.18, 3.0],
  ales: [44.13, 4.08], arles: [43.68, 4.63], "salon-de-provence": [43.64, 5.1], martigues: [43.4, 5.05],
  aubagne: [43.29, 5.57], frejus: [43.43, 6.74], hyeres: [43.12, 6.13], draguignan: [43.54, 6.46], gap: [44.56, 6.08],
  montelimar: [44.56, 4.75], "romans-sur-isere": [45.04, 5.05], vienne: [45.52, 4.87], "bourg-en-bresse": [46.21, 5.23],
  "villefranche-sur-saone": [45.99, 4.72], "thonon-les-bains": [46.37, 6.48], "aix-les-bains": [45.69, 5.91],
  evreux: [49.02, 1.15], dieppe: [49.92, 1.08], "cherbourg-en-cotentin": [49.63, -1.62], "saint-lo": [49.12, -1.09],
  alencon: [48.43, 0.09], lisieux: [49.15, 0.23], "boulogne-sur-mer": [50.73, 1.61], "saint-omer": [50.75, 2.25],
  cambrai: [50.18, 3.24], maubeuge: [50.28, 3.97], bethune: [50.53, 2.64], abbeville: [50.11, 1.83], meaux: [48.96, 2.88],
  melun: [48.54, 2.66], fontainebleau: [48.4, 2.7], pontoise: [49.05, 2.1], "mantes-la-jolie": [48.99, 1.72],
  "saint-germain-en-laye": [48.9, 2.09], sarcelles: [48.99, 2.38], "aulnay-sous-bois": [48.94, 2.5],
  "champigny-sur-marne": [48.82, 2.52], "saint-maur-des-fosses": [48.8, 2.49], "corbeil-essonnes": [48.61, 2.48],
  chelles: [48.88, 2.59], dreux: [48.74, 1.37], montargis: [48.0, 2.73], vierzon: [47.22, 2.07],
  chatellerault: [46.82, 0.55], saintes: [45.75, -0.63], rochefort: [45.94, -0.96], cognac: [45.7, -0.33],
  "les-sables-d-olonne": [46.5, -1.78], saumur: [47.26, -0.08], lannion: [48.73, -3.46], morlaix: [48.58, -3.83],
  fougeres: [48.35, -1.2], vitre: [48.12, -1.21],
};

export const SCHOOL_COORDINATES: Record<string, [number, number]> = { ...CITY_COORDINATES, ...SCHOOL_EXTRA_COORDINATES };
