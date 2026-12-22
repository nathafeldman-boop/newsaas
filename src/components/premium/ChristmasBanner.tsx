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

/** Habillage de Noël de la page des prix (22/12), jusqu'au 25 décembre au soir. */
export function isChristmasTime(now: number): boolean {
  return now < CHRISTMAS_OFFER_ENDS;
}
