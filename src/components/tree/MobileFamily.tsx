"use client";

import { useEffect, useRef } from "react";
import { DeletePersonButton } from "@/components/forms/DeletePersonButton";
import { PersonActions } from "./PersonActions";
import type { Family } from "@/lib/family";
import { fullName, lifeSentence, lifeYears } from "@/lib/utils";

interface MobileFamilyProps {
  family: Family;
  selectedId: string;
  onSelect: (id: string) => void;
  canEdit: boolean;
}

const card = "rounded border border-trait bg-white text-left";

export function MobileFamily({ family, selectedId, onSelect, canEdit }: MobileFamilyProps) {
  const top = useRef<HTMLDivElement>(null);
  const previous = useRef(selectedId);
  useEffect(() => {
    if (previous.current !== selectedId) top.current?.scrollIntoView({ block: "start" });
    previous.current = selectedId;
  }, [selectedId]);

  const person = family.persons.get(selectedId)!;
  const parents = family.parentsOf.get(selectedId) ?? [];
  const unions = family.unionsOf.get(selectedId) ?? [];

  return (
    <div ref={top} className="flex flex-col gap-4 p-4">
      <section className="flex flex-col gap-2">
        <h2 className="text-[15px] text-ardoise">Parents</h2>
        {parents.length ? (
          <div className="grid grid-cols-2 gap-2">
            {parents.map((id) => {
              const p = family.persons.get(id)!;
              return (
                <button key={id} type="button" onClick={() => onSelect(id)} className={`${card} min-h-14 px-3 py-2 text-sm leading-tight`}>
                  <b className="block wrap-anywhere text-[15px]">{fullName(p)}</b>
                  {lifeYears(p)}
                </button>
              );
            })}
          </div>
        ) : (
          <p>Parents inconnus pour l’instant.</p>
        )}
      </section>

      <section className="flex flex-col gap-3.5 rounded bg-encre p-5 text-white">
        <div className="flex flex-col gap-1">
          <h1 className="wrap-anywhere font-titre text-3xl font-bold leading-tight">{fullName(person)}</h1>
          <p className="text-brume">{lifeSentence(person)}</p>
        </div>
        {canEdit && <PersonActions key={selectedId} personId={selectedId} hasTwoParents={parents.length > 1} onDark />}
      </section>

      {unions.map((u) => {
        const partnerId = u.parentIds.find((id) => id !== selectedId);
        const partner = partnerId ? family.persons.get(partnerId)! : null;
        const stripe = <span aria-hidden="true" className="w-1.5 self-stretch" style={{ background: u.color }} />;
        return (
          <section key={u.id} className="flex flex-col gap-2">
            {partner ? (
              <button type="button" onClick={() => onSelect(partner.id)} className={`${card} flex min-h-12 items-center gap-3 overflow-hidden pr-3.5`}>
                {stripe}
                <span className="flex-1">
                  Avec <b>{fullName(partner)}</b>
                </span>
                <span className="shrink-0 text-sm">{lifeYears(partner)}</span>
              </button>
            ) : (
              <p className="flex min-h-12 items-center gap-3">{stripe}Autre parent inconnu</p>
            )}
            {u.childIds.map((id) => {
              const p = family.persons.get(id)!;
              return (
                <div key={id} className="flex items-center pl-6">
                  <span aria-hidden="true" className="h-0.5 w-5" style={{ background: u.color }} />
                  <button type="button" onClick={() => onSelect(id)} className={`${card} flex min-h-12 flex-1 items-center justify-between gap-3 px-3.5`}>
                    <b>{fullName(p)}</b>
                    <span className="shrink-0 text-sm">{lifeYears(p)}</span>
                  </button>
                </div>
              );
            })}
          </section>
        );
      })}
      {unions.length === 0 && <p>Ni partenaire ni enfant enregistré.</p>}
      {canEdit && <DeletePersonButton key={selectedId} personId={selectedId} personName={fullName(person)} />}
    </div>
  );
}
