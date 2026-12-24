import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { AddOfferForm } from "@/components/ajouter/AddOfferForm";

export const metadata: Metadata = { title: "Ajouter une offre", robots: { index: false } };

export default async function AddOfferPage({ searchParams }: { searchParams: Promise<{ lien?: string }> }) {
  const { lien } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/ajouter");

  return (
    <div className="mx-auto max-w-xl">
      <h1 style={{ fontSize: 30, margin: 0 }}>Ajoute une offre vue ailleurs</h1>
      <p style={{ fontSize: 15, lineHeight: 1.5, margin: "8px 0 0", color: "color-mix(in srgb, var(--color-text) 70%, transparent)" }}>
        Indeed, HelloWork, le site d&apos;une entreprise : colle le lien, ta lettre se prépare et ta candidature est suivie ici.
      </p>
      <AddOfferForm initialLink={typeof lien === "string" ? lien.slice(0, 2000) : ""} />
      <p style={{ fontSize: 12.5, marginTop: 16, color: "color-mix(in srgb, var(--color-text) 60%, transparent)" }}>Les offres que tu ajoutes ne sont visibles que par toi.</p>
    </div>
  );
}
