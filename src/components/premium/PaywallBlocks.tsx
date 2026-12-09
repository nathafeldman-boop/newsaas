import type { PublicTestimonial } from "@/lib/reviews/publicStats";

// Blocs du paywall (26/11, Nathan : « un paywall comme TrendSaaS, en blanc et
// en vert, les mêmes garanties »). Même ordre : garantie bien visible au-dessus
// des formules, puis avantages, questions, avis. Textes propres à Stageio.

const muted = "color-mix(in srgb, var(--color-text) 62%, transparent)";


const FAQ = [
  {
    q: "Stageio utilise-t-il l'IA pour mes candidatures ?",
    a: "Non. Tes lettres partent de modèles écrits à la main et se remplissent avec ton profil et l'offre ; ton CV se fait à partir de modèles. Tu relis et tu restes maître de ce que tu envoies.",
  },
  {
    q: "Je peux arrêter quand je veux ?",
    a: "Oui. Le mensuel et le trimestriel se résilient en deux clics depuis ton profil : tu gardes l'accès jusqu'à la fin de la période payée et rien n'est plus prélevé. L'accès à vie se paie une seule fois.",
  },
  {
    q: "Puis-je être remboursé ?",
    a: "Non : ton accès s'ouvre dès le paiement, et en payant tu renonces à ton droit de rétractation (CGV). Tu peux en revanche résilier à tout moment pour arrêter les prochains prélèvements.",
  },
  {
    q: "Quelle formule choisir ?",
    a: "Le 3 mois revient moins cher que deux mois de mensuel : c'est le bon choix si tu cherches sur plusieurs semaines. L'accès à vie se paie une fois et ne se renouvelle jamais.",
  },
];

export function PaywallFaq() {
  return (
    <section style={{ marginTop: 26 }}>
      <h2 style={{ fontSize: 18, margin: "0 0 10px" }}>Les questions qu&apos;on nous pose</h2>
      <div className="flex flex-col gap-2">
        {FAQ.map((f) => (
          <details key={f.q} className="card" style={{ padding: "12px 14px" }}>
            <summary style={{ cursor: "pointer", fontSize: 14, fontWeight: 700 }}>{f.q}</summary>
            <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.55, color: muted }}>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** Vrais avis approuvés (table reviews), jamais d'avis inventé ; rien si aucun. */
export function PaywallReviews({ reviews, average, count }: { reviews: PublicTestimonial[]; average: number | null; count: number }) {
  if (reviews.length === 0) return null;
  return (
    <section style={{ marginTop: 26 }}>
      <h2 style={{ fontSize: 18, margin: 0 }}>Ce qu&apos;ils en disent</h2>
      {average !== null && count > 0 && (
        <p style={{ margin: "4px 0 10px", fontSize: 13, color: muted }}>
          ★ {String(average).replace(".", ",")}/5 sur {count.toLocaleString("fr-FR")} avis vérifiés
        </p>
      )}
      <div className="flex flex-col gap-2">
        {reviews.map((r, i) => (
          <figure key={i} className="card flex gap-3" style={{ margin: 0, padding: "12px 14px", flexDirection: "row", alignItems: "flex-start" }}>
            <span
              aria-hidden
              style={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                flexShrink: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: 16,
                background: "var(--color-accent-100)",
                color: "var(--color-accent-700)",
              }}
            >
              {r.author.trim().charAt(0).toUpperCase() || "★"}
            </span>
            <div style={{ minWidth: 0 }}>
            <div aria-label={`${r.rating} sur 5`} style={{ color: "var(--color-accent-700)", fontSize: 13, letterSpacing: 1 }}>
              {"★".repeat(r.rating)}
            </div>
            <blockquote style={{ margin: "4px 0 0", fontSize: 13.5, lineHeight: 1.5 }}>« {r.quote} »</blockquote>
            <figcaption style={{ marginTop: 6, fontSize: 12, fontWeight: 700, color: muted }}>{r.author}</figcaption>
            </div>
          </figure>
        ))}
      </div>
    </section>
  );
}

const MONTH_EMOJI = ["❄️", "💼", "🌱", "🌷", "☀️", "🎓", "🏖️", "🗓️", "🍂", "🎃", "🍁", "🎄"];

/** Image du mois (page de calendrier), pour l'écran « c'est le moment » avant le paywall (27/11). */
export function MonthImage({ label, month }: { label: string; month: number }) {
  const top = label.startsWith("Mi-") ? "Mi" : label.split(" ")[0];
  const monthName = label.replace(/^Mi-/, "").split(" ").slice(-1)[0];
  return (
    <div
      role="img"
      aria-label={label}
      style={{
        width: 150,
        borderRadius: 24,
        background: "#fff",
        boxShadow: "0 18px 40px color-mix(in srgb, var(--color-accent) 30%, transparent)",
        overflow: "hidden",
        textAlign: "center",
        transform: "rotate(-4deg)",
      }}
    >
      <div style={{ background: "linear-gradient(135deg, var(--color-accent-700), var(--color-accent))", color: "#fff", fontSize: 14, fontWeight: 800, letterSpacing: "0.1em", padding: "8px 0", textTransform: "uppercase" }}>
        {top}
      </div>
      <div style={{ fontSize: 56, lineHeight: 1.1, padding: "10px 0 0" }}>{MONTH_EMOJI[month]}</div>
      <div style={{ fontSize: 20, fontWeight: 800, padding: "4px 6px 14px", textTransform: "capitalize", color: "var(--color-text)" }}>{monthName}</div>
    </div>
  );
}
