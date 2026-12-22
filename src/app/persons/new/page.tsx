import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { PersonForm } from "@/components/forms/PersonForm";
import { canEdit } from "@/lib/utils";

const EMPTY = { firstName: "", lastName: "", birthDate: null, deathDate: null };

export default async function NewPersonPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { enfantDe, partenaireDe, parentDe } = await searchParams;
  const session = await auth();
  if (!canEdit(session?.user.role)) redirect("/dashboard");

  const rawPersons = await prisma.person.findMany({
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
  });

  const persons = rawPersons.map((p) => ({
    ...p,
    birthDate: p.birthDate?.toISOString() ?? null,
    deathDate: p.deathDate?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  }));

  const known = (id: string | string[] | undefined) =>
    typeof id === "string" && persons.some((p) => p.id === id) ? [id] : [];
  const initialData = {
    ...EMPTY,
    parentIds: known(enfantDe),
    partnerIds: known(partenaireDe),
    childIds: known(parentDe).map((personId) => ({ personId })),
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Nouvelle personne</h1>
      <PersonForm persons={persons} initialData={initialData} />
    </div>
  );
}
