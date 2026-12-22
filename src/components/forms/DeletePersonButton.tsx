"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";

interface DeletePersonButtonProps {
  personId: string;
  personName: string;
}

export function DeletePersonButton({ personId, personName }: DeletePersonButtonProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleDelete() {
    setLoading(true);
    try {
      const res = await fetch(`/api/persons/${personId}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      router.push("/dashboard");
      router.refresh();
    } catch {
      setLoading(false);
      setFailed(true);
    }
  }

  if (confirming) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span role="status" className="w-full text-sm">
          {failed ? `${personName} n’a pas pu être supprimé. Réessayez.` : `Supprimer ${personName} ?`}
        </span>
        <Button variant="danger" size="sm" onClick={handleDelete} disabled={loading}>
          {loading ? "..." : "Confirmer"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
          Annuler
        </Button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      className="h-11 self-start text-[#a3262a] underline underline-offset-4"
    >
      Supprimer cette personne
    </button>
  );
}
