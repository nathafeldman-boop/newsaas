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
    a: "Oui. Le mensuel et le trimestriel se résilient depuis ton profil : tu gardes l'accès jusqu'à la fin de la période payée et rien n'est plus prélevé. L'accès à vie se paie une seule fois.",
  },
  {
    q: "Puis-je être remboursé ?",
    a: "Oui, avec la garantie 1 mois : 200 candidatures envoyées avec Stageio, 20 jours de connexion de suite, et aucun entretien obtenu, on te rembourse ton premier paiement (conditions complètes dans les CGV). En dehors de cette garantie, non : ton accès s'ouvre dès le paiement et tu renonces à ton droit de rétractation. Tu peux résilier à tout moment pour arrêter les prochains prélèvements.",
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

/**
 * Vrais avis seulement, rien si aucun. Pas de note moyenne (22/12) : les avis
 * à 1 étoile ne sont pas publiés, une moyenne « 5/5 » serait donc trompeuse.
 */
export function PaywallReviews({ reviews }: { reviews: PublicTestimonial[] }) {
  if (reviews.length === 0) return null;
  return (
    <section style={{ marginTop: 26 }}>
      <h2 style={{ fontSize: 18, margin: "0 0 10px" }}>Ils nous ont écrit</h2>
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
            <figcaption style={{ marginTop: 6, fontSize: 12, fontWeight: 700, color: muted }}>{r.author} · {r.via ?? "avis laissé sur Stageio"}</figcaption>
            </div>
          </figure>
        ))}
      </div>
    </section>
  );
}

const TRUST_ICON = "M8 12.3l2.7 2.7L16 9.6";

export type TrustPlan = "monthly" | "quarterly" | "lifetime";

/** « Plus de 6 800 inscrits », arrondi vers le bas pour rester vrai, ou null. */
export function membersLabel(members: number): string | null {
  const floor = Math.floor(members / 100) * 100;
  return floor >= 100 ? `Plus de ${floor.toLocaleString("fr-FR")} inscrits` : null;
}

/** Ce qui se passe quand on paie : montant du jour, suite, carte. Faits seulement. */
export function payFacts(plan: TrustPlan, price: string, nextPrice: string = price): { title: string; text: string }[] {
  const nbsp = (v: string) => v.replace(" ", "\u00a0");
  const p = nbsp(price);
  return [
    plan === "lifetime"
      ? { title: `Tu paies ${p} une seule fois`, text: "Pas d'abonnement, aucun autre prélèvement." }
      : {
          title: `Aujourd'hui tu paies ${p}, rien d'autre`,
          text: `Le prochain paiement est dans ${plan === "quarterly" ? "3 mois" : "1 mois"}, à ${nbsp(nextPrice)}. Tu peux arrêter avant.`,
        },
    ...(plan === "lifetime"
      ? []
      : [{ title: "Tu arrêtes toi-même, depuis ton profil", text: "Pas de courrier, pas d'appel. Tu gardes l'accès jusqu'à la fin de la période payée." }]),
    { title: "Ta carte est saisie chez Stripe", text: "Stageio ne la voit jamais. Apple Pay et Google Pay sont aussi acceptés." },
  ];
}

/** Juste sous le bouton de paiement : 64 personnes sur 77 (décembre) ouvraient le paiement sans rien tenter. */
export function PayFacts({ plan, price, nextPrice }: { plan: TrustPlan; price: string; nextPrice?: string }) {
  return (
    <ul style={{ listStyle: "none", margin: "14px 0 0", padding: "4px 14px", borderRadius: 16, border: "1px solid var(--color-divider)", background: "#fff", textAlign: "left" }}>
      {payFacts(plan, price, nextPrice).map((l, i) => (
        <li key={l.title} className="flex gap-3" style={{ padding: "11px 0", borderTop: i > 0 ? "1px solid var(--color-divider)" : undefined }}>
          <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent-700)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <circle cx="12" cy="12" r="9.5" />
            <path d={TRUST_ICON} />
          </svg>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.3 }}>{l.title}</div>
            <div style={{ marginTop: 2, fontSize: 13, lineHeight: 1.4, color: muted }}>{l.text}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Qui est derrière Stageio, d'où viennent les offres, à qui écrire. */
export function PaywallFounder({ members }: { members: number }) {
  const label = membersLabel(members);
  return (
    <section style={{ marginTop: 26, padding: "16px 14px", borderRadius: 16, border: "1px solid var(--color-divider)", background: "#fff" }}>
      <div className="flex items-center gap-3">
        <span aria-hidden style={{ width: 46, height: 46, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 19, background: "var(--color-accent-700)", color: "#fff" }}>
          N
        </span>
        <div>
          <h2 style={{ fontSize: 17, margin: 0, lineHeight: 1.25 }}>Nathan, créateur de Stageio</h2>
          {label && <div style={{ marginTop: 2, fontSize: 13, color: muted }}>{label} sur le site</div>}
        </div>
      </div>
      <p style={{ margin: "12px 0 0", fontSize: 14, lineHeight: 1.5 }}>
        Les offres viennent de France Travail, d&apos;Adzuna et des sites des entreprises. Tu peux toutes les parcourir gratuitement avant de payer.
      </p>
      <p style={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.5 }}>
        Une question avant de payer ? Écris-moi :{" "}
        <a href="mailto:contact@stageio.fr?subject=Question%20avant%20de%20payer" style={{ color: "var(--color-accent-700)", fontWeight: 700 }}>
          contact@stageio.fr
        </a>
      </p>
    </section>
  );
}

/** Pourquoi faire confiance (22/12) : seulement des faits vérifiables. */
export function PaywallTrust({ members }: { members: number }) {
  // Arrondi vers le bas, pour que « plus de » reste vrai.
  const floor = Math.floor(members / 100) * 100;
  const lines: { title: string; text: string }[] = [
    ...(floor >= 100 ? [{ title: `Plus de ${floor.toLocaleString("fr-FR")} inscrits`, text: "Ils cherchent leur alternance, leur stage ou leur emploi avec Stageio." }] : []),
    { title: "Paiement par Stripe", text: "Ta carte est saisie chez Stripe. Stageio ne la voit jamais." },
    { title: "Tu arrêtes quand tu veux", text: "Tu résilies toi-même depuis ton profil, et tu gardes l'accès jusqu'à la fin de la période payée." },
    { title: "Une question avant de payer ?", text: "Écris-nous : contact@stageio.fr" },
  ];
  return (
    <section style={{ marginTop: 22 }}>
      <h2 style={{ fontSize: 18, margin: "0 0 10px" }}>Tu peux nous faire confiance</h2>
      <ul style={{ listStyle: "none", margin: 0, padding: "4px 14px", borderRadius: 16, border: "1px solid var(--color-divider)", background: "#fff" }}>
        {lines.map((l, i) => (
          <li key={l.title} className="flex gap-3" style={{ padding: "11px 0", borderTop: i > 0 ? "1px solid var(--color-divider)" : undefined }}>
            <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent-700)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
              <circle cx="12" cy="12" r="9.5" />
              <path d={TRUST_ICON} />
            </svg>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.3 }}>{l.title}</div>
              <div style={{ marginTop: 2, fontSize: 13, lineHeight: 1.4, color: muted }}>{l.text}</div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const MONTH_EMOJI = ["", "", "", "", "", "", "", "", "", "", "", ""];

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
