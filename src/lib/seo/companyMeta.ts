import { isRecruiter } from "@/lib/seo/schools";

// Titres et descriptions Google des pages /entreprises (30/12) : le modèle
// ajoute « | Stageio » (10 caractères) au titre, Google coupe vers 60 et 160.
export const TITLE_MAX = 50;
export const DESCRIPTION_MAX = 160;

const offers = (count: number) => `${count.toLocaleString("fr-FR")} offre${count > 1 ? "s" : ""}`;

/** Nom raccourci au dernier mot entier. */
function shorten(label: string, max: number): string {
  if (label.length <= max) return label;
  const cut = label.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s\-–:,&]+$/, "")}…`;
}

/**
 * Nom en tête et « recrutement » (requêtes réelles : « airbus stage »,
 * « intermarché recrutement alternance »). Une école ou un organisme de
 * formation publie des offres mais ne recrute pas : on ne le dit pas.
 */
export function companyTitle(label: string, kind: string, count: number): string {
  const what = isRecruiter(label) ? `recrutement en ${kind}` : `offres en ${kind}`;
  const options = [`${label} : ${what} (${offers(count)})`, `${label} : ${what}`, `${label} : ${kind}`];
  const found = options.find((o) => o.length <= TITLE_MAX);
  if (found) return found;
  const tail = ` : ${kind}`;
  return `${shorten(label, TITLE_MAX - tail.length)}${tail}`;
}

export function companyDescription(label: string, kind: string, count: number, cities: string[]): string {
  const name = shorten(label, 60);
  const start = isRecruiter(label) ? `${name} recrute : ${offers(count)} en ${kind}` : `${offers(count)} en ${kind} publiée${count > 1 ? "s" : ""} par ${name}`;
  const end = ". Métiers, villes et salaires, mis à jour chaque jour.";
  // Autant de villes que la place le permet.
  for (let i = cities.length; i > 0; i--) {
    const text = `${start} à ${cities.slice(0, i).join(", ")}${end}`;
    if (text.length <= DESCRIPTION_MAX) return text;
  }
  return `${start}${end}`;
}
