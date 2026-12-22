"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PersonSearch } from "@/components/layout/PersonSearch";
import { canAdmin, canEdit, cn } from "@/lib/utils";
import type { Role } from "@/types";

interface NavbarProps {
  userEmail: string;
  userRole: Role;
}

const ROLE_LABELS: Record<Role, string> = { ADMIN: "Admin", EDITOR: "Éditeur", READER: "Lecteur" };

export function Navbar({ userEmail, userRole }: NavbarProps) {
  const pathname = usePathname();
  const items = [
    { href: "/dashboard", label: "Arbre" },
    ...(canAdmin(userRole)
      ? [
          { href: "/pdf-import", label: "Importer un PDF" },
          { href: "/users", label: "Accès" },
        ]
      : []),
  ];

  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-2.5 bg-encre px-4 py-2.5 text-white md:px-6">
      <Link href="/dashboard" className="font-titre text-xl font-bold">
        FamilyTree
      </Link>
      <nav aria-label="Navigation principale" className="flex flex-wrap gap-1">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={pathname === item.href ? "page" : undefined}
            className={cn(
              "flex h-11 items-center rounded px-3.5",
              pathname === item.href ? "bg-encre-clair" : "text-brume hover:bg-encre-clair"
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="order-last w-full lg:order-none lg:ml-auto lg:w-auto lg:max-w-105 lg:flex-1">
        <PersonSearch />
      </div>
      {canEdit(userRole) && (
        <Link href="/persons/new" className="flex h-11 items-center rounded bg-ambre px-4 font-bold text-encre hover:bg-white">
          Ajouter une personne
        </Link>
      )}
      <details
        className="relative ml-auto lg:ml-0"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
        }}
      >
        <summary className="flex h-11 cursor-pointer list-none items-center rounded px-2 text-brume hover:bg-encre-clair [&::-webkit-details-marker]:hidden">
          Mon compte
        </summary>
        <div className="absolute right-0 top-12.5 z-30 flex flex-col gap-1 rounded bg-white p-4 text-encre shadow-xl">
          <span className="font-bold">{userEmail}</span>
          <span className="text-sm text-ardoise">{ROLE_LABELS[userRole]}</span>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="mt-1 h-11 self-start text-petrole underline underline-offset-4"
          >
            Se déconnecter
          </button>
        </div>
      </details>
    </header>
  );
}
