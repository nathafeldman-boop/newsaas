"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

// Navigation de l'admin, regroupée par question (« comment va Stageio »,
// « qui sont les clients », « d'où viennent-ils »…). Barre latérale sur
// ordinateur, bandeau défilant sur téléphone.
// 11/12 (Nathan : « enlève le maximum de trucs inutiles, garde tout ce qui
// fait gagner de l'argent ») : Tâches et Vue d'ensemble en premier, le reste
// réduit aux pages utiles pour les ventes. Les autres pages existent encore
// (adresse directe) mais ne sont plus dans le menu.
const GROUPS = [
  {
    title: "Au quotidien",
    links: [
      { href: "/admin/taches", label: "Tâches" },
      { href: "/admin", label: "Vue d'ensemble" },
    ],
  },
  {
    title: "Argent",
    links: [
      { href: "/admin/revenus", label: "Revenus et MRR" },
      { href: "/admin/objectifs", label: "Objectifs" },
      { href: "/admin/acquisition", label: "Conversion et paywall" },
      { href: "/admin/tests", label: "Tests de prix" },
      { href: "/admin/abonnements", label: "Abonnements et churn" },
    ],
  },
  {
    title: "Trafic",
    links: [
      { href: "/admin/trafic", label: "Trafic et sources" },
      { href: "/admin/inscriptions", label: "Inscriptions jour par jour" },
    ],
  },
  {
    title: "Clients",
    links: [
      { href: "/admin/premium", label: "Payants" },
      { href: "/admin/users", label: "Utilisateurs" },
      { href: "/admin/annulations", label: "Motifs d'annulation" },
      { href: "/admin/remboursements", label: "Remboursements" },
    ],
  },
  {
    title: "Technique",
    links: [
      { href: "/admin/sante", label: "Santé et données" },
      { href: "/admin/offres", label: "Offres" },
    ],
  },
];

export function AdminNav() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  return (
    <nav aria-label="Admin" className="admin-nav">
      {GROUPS.map((group) => (
        <div key={group.title} className="admin-nav-group">
          <div className="admin-nav-title">{group.title}</div>
          {group.links.map((link) => (
            <Link key={link.href} href={link.href} className={cn("admin-nav-link", isActive(link.href) && "is-active")} aria-current={isActive(link.href) ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
