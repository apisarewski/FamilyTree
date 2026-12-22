"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

const RELATIVES = [
  { param: "enfantDe", label: "Un enfant" },
  { param: "partenaireDe", label: "Un partenaire" },
  { param: "parentDe", label: "Un parent" },
];

export function PersonActions({ personId, hasTwoParents, onDark = false }: { personId: string; hasTwoParents: boolean; onDark?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/persons/${personId}/edit`}
        className={cn(
          "flex h-11 items-center rounded px-4.5 font-bold",
          onDark ? "bg-ambre text-encre" : "bg-petrole text-white hover:bg-petrole-fonce"
        )}
      >
        Modifier
      </Link>
      <details
        className="relative"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open = false;
        }}
      >
        <summary
          className={cn(
            "flex h-11 cursor-pointer list-none items-center rounded px-4 [&::-webkit-details-marker]:hidden",
            onDark ? "bg-encre-clair text-white" : "border border-champ hover:bg-brume-clair"
          )}
        >
          Ajouter un proche
        </summary>
        <div className="absolute left-0 top-12.5 z-20 w-48 rounded bg-white p-1.5 text-encre shadow-xl">
          {RELATIVES.filter((r) => r.param !== "parentDe" || !hasTwoParents).map((r) => (
            <Link
              key={r.param}
              href={`/persons/new?${r.param}=${personId}`}
              className="flex h-11 items-center rounded-sm px-3 hover:bg-brume-clair"
            >
              {r.label}
            </Link>
          ))}
        </div>
      </details>
    </div>
  );
}
