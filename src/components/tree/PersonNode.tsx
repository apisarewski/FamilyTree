"use client";

import { memo } from "react";
import { cn, fullName, lifeYears } from "@/lib/utils";
import type { Person } from "@/types";

export interface PersonNodeData {
  person: Person;
  state: "selected" | "near" | "other";
  onSelect: (id: string) => void;
}

export const PersonNode = memo(function PersonNode({ data }: { data: PersonNodeData }) {
  const { person, state, onSelect } = data;
  return (
    <button
      type="button"
      onClick={() => onSelect(person.id)}
      aria-pressed={state === "selected"}
      title={fullName(person)}
      className={cn(
        "pointer-events-auto block h-14 w-46 rounded px-3 text-left text-[13px] leading-tight",
        state === "selected"
          ? "border-2 border-encre bg-encre text-white"
          : cn(
              "text-encre hover:border-encre",
              state === "near" ? "border-2 border-encre" : "border border-trait",
              person.deathDate ? "bg-[#d3dde4]" : "bg-white"
            )
      )}
    >
      <b className="block truncate text-[15px]">{fullName(person)}</b>
      {lifeYears(person)}
    </button>
  );
});
