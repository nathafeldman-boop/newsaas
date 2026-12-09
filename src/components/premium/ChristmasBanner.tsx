// 3/12 (Nathan : « mets un bandeau offre de Noël et qu'on va augmenter les
// prix après Noël ») : bandeau du paywall jusqu'au 25 décembre au soir (heure
// de Paris). Engagement à tenir : les prix de bienvenue augmentent le 26/12.
// Aucun montant de hausse annoncé tant qu'il n'est pas décidé.
export const CHRISTMAS_OFFER_ENDS = Date.parse("2026-12-25T23:00:00Z");

function daysLeft(now: number): number {
  return Math.max(1, Math.ceil((CHRISTMAS_OFFER_ENDS - now) / 86_400_000));
}

// 5/12 (Nathan : « le bandeau a fait vendre, mets-le plus en évidence ») :
// rappel compact juste au-dessus du bouton de paiement.
export function ChristmasReminder({ now }: { now: number }) {
  if (now >= CHRISTMAS_OFFER_ENDS) return null;
  const days = daysLeft(now);
  return (
    <p
      role="note"
      style={{ margin: "12px 0 0", padding: "8px 12px", borderRadius: 12, background: "#b3261e", color: "#fff", fontSize: 13, fontWeight: 800, textAlign: "center" }}
    >
      Offre de Noël : ces prix augmentent après Noël · plus que {days} jour{days > 1 ? "s" : ""}
    </p>
  );
}

// 9/12 (Nathan : « une grosse case offre de Noël en blanc […] un tout petit
// paragraphe d'une phrase, un slogan fort ») : case blanche, « Offre de Noël »
// en gros, une phrase dessous. Toute la case mène aux formules.
export function ChristmasBanner({ now }: { now: number }) {
  if (now >= CHRISTMAS_OFFER_ENDS) return null;
  const days = daysLeft(now);
  return (
    <a
      href="#formules"
      className="animate-in"
      role="note"
      style={{
        display: "block",
        marginTop: 16,
        padding: "18px 20px",
        borderRadius: 22,
        background: "#fff",
        border: "2px solid #b3261e",
        boxShadow: "0 10px 24px rgba(179,38,30,0.14)",
        color: "#b3261e",
        textAlign: "center",
        textDecoration: "none",
      }}
    >
      <span style={{ display: "block", fontSize: 11.5, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.8 }}>
        Plus que {days} jour{days > 1 ? "s" : ""}
      </span>
      <span style={{ display: "block", marginTop: 2, fontSize: 32, fontWeight: 900, lineHeight: 1.1, letterSpacing: "-0.02em" }}>Offre de Noël</span>
      <span style={{ display: "block", marginTop: 6, fontSize: 12.5, fontWeight: 600, lineHeight: 1.35, color: "#5b3a37" }}>
        Le meilleur cadeau de Noël, c&apos;est ton alternance.
      </span>
    </a>
  );
}
