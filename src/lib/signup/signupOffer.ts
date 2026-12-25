import { extractOfferId } from "@/lib/offers/publicUrl";
import { normalizeCityKey, titleCase } from "@/lib/offers/segments";
import { cleanJobTitle } from "@/lib/seo/cleanJobTitle";
import { UNNAMED_EMPLOYER } from "@/lib/seo/jobPosting";
import { createPublicClient } from "@/lib/supabase/public";

export type SignupOffer = { title: string; place: string };

type OfferRow = { title: string; company: string | null; location: string | null };

/** « Mairie de Lyon · Lyon », sans employeur masqué ni morceau vide. */
export function signupOfferCard(row: OfferRow): SignupOffer {
  const company = row.company && !UNNAMED_EMPLOYER.test(row.company) ? row.company : null;
  const city = row.location ? titleCase(normalizeCityKey(row.location)) : null;
  return { title: cleanJobTitle(row.title), place: [company, city].filter(Boolean).join(" · ") };
}

/** Offre d'où vient le clic (?offre=), relue en base : jamais un texte pris dans l'URL. Null si elle n'est plus en ligne. */
export async function signupOffer(param: string | undefined): Promise<SignupOffer | null> {
  const id = param ? extractOfferId(param) : null;
  if (!id) return null;
  try {
    const { data } = await createPublicClient().from("offers").select("title, company, location").eq("id", id).eq("is_active", true).maybeSingle();
    return data ? signupOfferCard(data) : null;
  } catch {
    // La carte est un plus : l'inscription ne doit jamais tomber avec elle.
    return null;
  }
}
