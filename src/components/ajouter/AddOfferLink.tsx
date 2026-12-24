import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

// Entrée vers /ajouter, visible aussi pour ceux qui ne connaissent pas la fonction.
export function AddOfferLink() {
  return (
    <Link href="/ajouter" className="card mt-4" style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: "14px 16px", textDecoration: "none", color: "inherit" }}>
      <span aria-hidden className="flex items-center justify-center" style={{ width: 40, height: 40, borderRadius: 14, flexShrink: 0, background: "var(--color-accent)", color: "#fff" }}>
        <Icon name="plus" size={20} strokeWidth={2.4} />
      </span>
      <span style={{ minWidth: 0 }}>
        <strong style={{ display: "block", fontSize: 15 }}>Une offre vue ailleurs ?</strong>
        <span style={{ fontSize: 13, color: "color-mix(in srgb, var(--color-text) 65%, transparent)" }}>Colle le lien, on prépare ta candidature.</span>
      </span>
    </Link>
  );
}
