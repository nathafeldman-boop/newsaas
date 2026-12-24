"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Rappel dans l'appli de l'offre reçue par email (24/12) : mêmes prix, même
// fin. Pas sur le swipe (la place manque) ni là où les prix sont déjà affichés.
export function NoelReminder() {
  const path = usePathname();
  if (path.startsWith("/swipe") || path.startsWith("/premium") || path.startsWith("/candidature")) return null;
  return (
    <Link
      href="/premium?source=rappel_noel"
      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 18, padding: "14px 16px", borderRadius: 18, background: "#a50d1f", color: "#fff", textDecoration: "none" }}
    >
      <span style={{ minWidth: 0 }}>
        <strong style={{ display: "block", fontSize: 16, lineHeight: 1.3 }}>Ton cadeau de Noël&nbsp;: 3&nbsp;€ le premier mois</strong>
        <span style={{ display: "block", fontSize: 14, lineHeight: 1.4, marginTop: 2 }}>Puis 9,99&nbsp;€/mois. Ou à vie pour 56&nbsp;€. Jusqu&apos;au 31 décembre.</span>
      </span>
      <span style={{ flexShrink: 0, padding: "9px 14px", borderRadius: 999, background: "#fff", color: "#a50d1f", fontSize: 14, fontWeight: 800 }}>Ouvrir</span>
    </Link>
  );
}
