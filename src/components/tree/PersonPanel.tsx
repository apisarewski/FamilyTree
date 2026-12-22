"use client";

import { DeletePersonButton } from "@/components/forms/DeletePersonButton";
import { PersonActions } from "./PersonActions";
import type { Family } from "@/lib/family";
import { fullName, lifeSentence, lifeYears, normalize } from "@/lib/utils";

interface PersonPanelProps {
  family: Family;
  personId: string;
  onSelect: (id: string) => void;
  canEdit: boolean;
}

export function PersonPanel({ family, personId, onSelect, canEdit }: PersonPanelProps) {
  const person = family.persons.get(personId)!;
  const parents = family.parentsOf.get(personId) ?? [];
  const unions = family.unionsOf.get(personId) ?? [];

  const row = (id: string) => {
    const p = family.persons.get(id)!;
    return (
      <li key={id}>
        <button
          type="button"
          onClick={() => onSelect(id)}
          className="-mx-2.5 flex min-h-11 w-[calc(100%+1.25rem)] items-center justify-between gap-3 rounded-sm px-2.5 text-left hover:bg-brume-clair"
        >
          <span className="text-petrole">{fullName(p)}</span>
          <span className="shrink-0 text-sm text-ardoise">{lifeYears(p)}</span>
        </button>
      </li>
    );
  };

  return (
    <aside aria-label="Fiche de la personne" className="flex w-90 shrink-0 flex-col gap-6 overflow-y-auto bg-white px-7 py-7">
      <div className="flex flex-col gap-1.5">
        <h2 className="wrap-anywhere font-titre text-[34px] font-bold leading-[1.08]">{fullName(person)}</h2>
        <p className="text-ardoise">{lifeSentence(person)}</p>
      </div>
      {canEdit && <PersonActions personId={personId} hasTwoParents={parents.length > 1} />}

      <section>
        <h3 className="font-bold">Parents</h3>
        {parents.length ? <ul>{parents.map(row)}</ul> : <p className="mt-1 text-ardoise">Parents inconnus pour l’instant.</p>}
      </section>

      {unions.map((u) => {
        const partnerId = u.parentIds.find((id) => id !== personId);
        const partner = partnerId ? family.persons.get(partnerId)! : null;
        return (
          <section key={u.id}>
            <h3 className="flex items-center gap-2 font-bold">
              <span aria-hidden="true" className="h-1.5 w-5 shrink-0" style={{ background: u.color }} />
              {partner ? `Avec ${fullName(partner)}` : "Autre parent inconnu"}
            </h3>
            {u.childIds.length ? <ul>{u.childIds.map(row)}</ul> : <p className="mt-1 text-ardoise">Aucun enfant enregistré.</p>}
            {partner && (
              <button
                type="button"
                onClick={() => onSelect(partner.id)}
                className="min-h-11 text-left text-sm text-ardoise underline underline-offset-4 hover:text-encre"
              >
                Voir la fiche {/^[aeiouyh]/.test(normalize(partner.firstName)) ? "d’" : "de "}
                {partner.firstName}
              </button>
            )}
          </section>
        );
      })}
      {unions.length === 0 && <p className="text-ardoise">Ni partenaire ni enfant enregistré.</p>}

      {canEdit && (
        <div className="mt-auto border-t border-brume pt-4">
          <DeletePersonButton personId={personId} personName={fullName(person)} />
        </div>
      )}
    </aside>
  );
}
