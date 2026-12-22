"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { fullName, lifeYears, normalize } from "@/lib/utils";
import type { Person } from "@/types";

export function PersonSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [persons, setPersons] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);

  async function load() {
    try {
      const res = await fetch("/api/persons");
      if (!res.ok) throw new Error();
      setPersons(await res.json());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }

  const words = normalize(query).split(/\s+/).filter(Boolean);
  const startsWith = (p: Person) => normalize(fullName(p)).startsWith(words.join(" "));
  const results = words.length
    ? (persons ?? [])
        .filter((p) => words.every((w) => normalize(fullName(p)).includes(w)))
        .sort((a, b) => Number(startsWith(b)) - Number(startsWith(a)))
        .slice(0, 8)
    : [];

  function pick(person: Person) {
    setQuery("");
    const url = `/dashboard?personne=${person.id}`;
    if (pathname === "/dashboard") window.history.pushState(null, "", url);
    else router.push(url);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") setQuery("");
    if (!results.length) return;
    if (e.key === "ArrowDown") setActive((active + 1) % results.length);
    else if (e.key === "ArrowUp") setActive((active - 1 + results.length) % results.length);
    else if (e.key === "Enter") pick(results[active] ?? results[0]);
    else return;
    e.preventDefault();
  }

  return (
    <div
      className="relative w-full"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setQuery("");
      }}
    >
      <label htmlFor="recherche" className="sr-only">
        Rechercher une personne
      </label>
      <svg aria-hidden="true" viewBox="0 0 18 18" className="absolute left-3.5 top-3.25 size-4.5 fill-none stroke-ardoise stroke-2">
        <circle cx="7.5" cy="7.5" r="5.5" />
        <path d="M12 12 L16 16" strokeLinecap="round" />
      </svg>
      <input
        id="recherche"
        type="search"
        role="combobox"
        autoComplete="off"
        aria-expanded={words.length > 0}
        aria-controls="recherche-resultats"
        aria-activedescendant={results.length ? `resultat-${active}` : undefined}
        placeholder="Rechercher une personne"
        value={query}
        onFocus={load}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        className="h-11 w-full rounded bg-white pl-10.5 pr-3.5 text-encre placeholder:text-ardoise"
      />
      {words.length > 0 && (
        <div className="absolute inset-x-0 top-12.5 z-30 rounded bg-white p-1.5 text-encre shadow-xl">
          <ul id="recherche-resultats" role="listbox" aria-label="Personnes trouvées">
            {results.map((p, i) => (
              <li
                key={p.id}
                id={`resultat-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => pick(p)}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-sm px-3 ${i === active ? "bg-brume-clair" : ""}`}
              >
                <b>{fullName(p)}</b>
                <span className="shrink-0 text-sm text-ardoise">{lifeYears(p)}</span>
              </li>
            ))}
          </ul>
          {results.length === 0 && (
            <p role="status" className="p-3">
              {failed
                ? "La recherche n’a pas pu charger les personnes. Rechargez la page."
                : persons
                  ? "Personne à ce nom dans l’arbre. Essayez le prénom seul."
                  : "Recherche en cours."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
