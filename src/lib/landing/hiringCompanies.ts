import { createAdminClient } from "@/lib/supabase/admin";
import { COMPANY_LOGOS, type CompanyLogo } from "@/lib/landing/companyLogos";

/** Seulement les entreprises qui ont au moins une offre en ligne en ce moment. */
export async function getHiringCompanies(): Promise<CompanyLogo[]> {
  const admin = createAdminClient();
  const live = await Promise.all(
    COMPANY_LOGOS.map(async (c) => {
      const { data, error } = await admin.from("offers").select("id").eq("is_active", true).or(`company.ilike."${c.prefix}",company.ilike."${c.prefix} %",company.ilike."${c.prefix}'%"`).limit(1);
      return !error && (data ?? []).length > 0;
    }),
  ).catch(() => COMPANY_LOGOS.map(() => false));
  return COMPANY_LOGOS.filter((_, i) => live[i]);
}
