// Formules des funnels Stageia et Jowbly (test du 16/12, Nathan : « mêmes prix
// que sur les captures », option 2 : « mêmes prix, sans limite »). Toutes les
// formules donnent le même Premium Stageio illimité ; seuls le nom, le prix et
// la périodicité viennent du funnel copié. Les prix Stripe correspondants sont
// créés sur le compte (PRICE_IDS) ; sans identifiant, la formule est refusée.

import type { FunnelGroup } from "@/lib/ab/funnel";

export type FunnelPlanKey = "sa_essentiel" | "sa_pro" | "sa_max" | "jb_semaine" | "jb_mensuel" | "jb_trimestriel" | "jb_saver";

export type FunnelPlan = {
  key: FunnelPlanKey;
  group: Extract<FunnelGroup, "stageia" | "jowbly">;
  name: string;
  /** Montant en centimes, tel qu'affiché. */
  cents: number;
  /** « par mois », « par semaine », « pour 3 mois ». */
  period: string;
  /** Texte court de prélèvement. */
  billing: string;
  priceId: string;
};

export const FUNNEL_PLANS: Record<FunnelPlanKey, FunnelPlan> = {
  sa_essentiel: { key: "sa_essentiel", group: "stageia", name: "Essentiel", cents: 999, period: "par mois", billing: "prélevé chaque mois", priceId: "price_1UnJ9ZRd6r34OMU6cNXkVfqD" },
  sa_pro: { key: "sa_pro", group: "stageia", name: "Pro", cents: 1999, period: "par mois", billing: "prélevé chaque mois", priceId: "price_1UnJ9cRd6r34OMU63YWHNJGZ" },
  sa_max: { key: "sa_max", group: "stageia", name: "Max", cents: 3000, period: "par mois", billing: "prélevé chaque mois", priceId: "price_1UnJ9gRd6r34OMU6uMc8ntaU" },
  jb_semaine: { key: "jb_semaine", group: "jowbly", name: "Semaine", cents: 1499, period: "par semaine", billing: "prélevé chaque semaine", priceId: "price_1UnJ9jRd6r34OMU6moAFpsTf" },
  jb_mensuel: { key: "jb_mensuel", group: "jowbly", name: "Mensuel", cents: 2999, period: "par mois", billing: "prélevé chaque mois", priceId: "price_1UnJ9oRd6r34OMU6LXN8qMez" },
  jb_trimestriel: { key: "jb_trimestriel", group: "jowbly", name: "Trimestriel", cents: 4999, period: "pour 3 mois", billing: "prélevé tous les 3 mois", priceId: "price_1UnJ9uRd6r34OMU6mcWWn2Ml" },
  jb_saver: { key: "jb_saver", group: "jowbly", name: "Saver", cents: 999, period: "par mois", billing: "prélevé chaque mois", priceId: "price_1UnJ9xRd6r34OMU6xr9qfVLg" },
};

export function isFunnelPlanKey(v: unknown): v is FunnelPlanKey {
  return typeof v === "string" && v in FUNNEL_PLANS;
}

export const eurosLabel = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} €`;
