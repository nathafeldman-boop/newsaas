import type { Metadata } from "next";
import { createAdminClient } from "@/lib/supabase/admin";
import { submitFeedbackAction } from "@/app/avis/[token]/actions";

// Page de réponse à la demande d'avis envoyée par Nathan (12/12). Lien
// personnel (jeton) : pas besoin de se connecter. Jamais indexée.
export const metadata: Metadata = { title: "Ton avis", robots: { index: false, follow: false } };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function FeedbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ merci?: string; vide?: string; erreur?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;
  const db = createAdminClient() as unknown as {
    from: (t: string) => { select: (c: string) => { eq: (c: string, v: string) => { maybeSingle: () => PromiseLike<{ data: { first_name: string | null } | null }> } } };
  };
  const row = UUID_RE.test(token) ? (await db.from("customer_feedback").select("first_name").eq("token", token).maybeSingle()).data : null;

  const box = { maxWidth: 520, margin: "0 auto", padding: "40px 20px" } as const;
  if (!row) {
    return (
      <main style={box}>
        <h1 style={{ fontSize: 22 }}>Lien expiré</h1>
        <p>Ce lien ne marche plus. Tu peux répondre directement à l&apos;email de Nathan.</p>
      </main>
    );
  }
  if (sp.merci) {
    return (
      <main style={box}>
        <h1 style={{ fontSize: 22 }}>Merci{row.first_name ? ` ${row.first_name}` : ""} !</h1>
        <p>Ta réponse est bien arrivée. Je la lis moi-même, elle va nous aider à améliorer Stageio.</p>
        <p>Nathan, fondateur de Stageio</p>
      </main>
    );
  }
  const field = { width: "100%", minHeight: 96, padding: 12, borderRadius: 12, border: "1px solid #ccc", fontSize: 15, fontFamily: "inherit" } as const;
  return (
    <main style={box}>
      <h1 style={{ fontSize: 22, margin: "0 0 6px" }}>{row.first_name ? `${row.first_name}, ton avis compte` : "Ton avis compte"}</h1>
      <p style={{ margin: "0 0 20px", color: "#555" }}>Deux questions, une minute. Sois franc, même si c&apos;est négatif.</p>
      {sp.vide && <p style={{ color: "#c0392b" }}>Écris au moins une réponse.</p>}
      {sp.erreur && <p style={{ color: "#c0392b" }}>Ta réponse n&apos;a pas pu être enregistrée, réessaie.</p>}
      <form action={submitFeedbackAction} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <input type="hidden" name="token" value={token} />
        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontWeight: 600 }}>
          Pourquoi tu as pris Premium ?
          <textarea name="why_paid" maxLength={2000} style={field} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontWeight: 600 }}>
          Qu&apos;est-ce qui a failli te faire partir, ou te ferait partir ?
          <textarea name="almost_left" maxLength={2000} style={field} />
        </label>
        <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14 }}>
          <input type="checkbox" name="can_quote" style={{ marginTop: 3 }} />
          <span>J&apos;accepte que Stageio cite ma réponse sur son site, avec mon prénom seulement.</span>
        </label>
        <button type="submit" style={{ background: "#0c7a44", color: "#fff", border: 0, borderRadius: 12, padding: "13px 18px", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
          Envoyer ma réponse
        </button>
      </form>
    </main>
  );
}
