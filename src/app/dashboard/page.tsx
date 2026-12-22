import { FamilyTree } from "@/components/tree/FamilyTree";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { canEdit } from "@/lib/utils";

async function getTreeData() {
  try {
    const [persons, relationships] = await Promise.all([
      prisma.person.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.relationship.findMany(),
    ]);
    return {
      failed: false,
      persons: persons.map((p) => ({
        ...p,
        birthDate: p.birthDate?.toISOString() ?? null,
        deathDate: p.deathDate?.toISOString() ?? null,
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
      })),
      relationships: relationships.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error(error);
    return { failed: true, persons: [], relationships: [] };
  }
}

export default async function DashboardPage() {
  const session = await auth();
  const { failed, persons, relationships } = await getTreeData();
  const editor = canEdit(session?.user.role);

  if (failed) {
    return (
      <div role="alert" className="m-auto flex max-w-md flex-col gap-2 p-6">
        <h1 className="font-titre text-3xl font-bold">L’arbre n’a pas pu être chargé</h1>
        <p>La base de données ne répond pas. Vérifiez qu’elle est démarrée, puis rechargez la page.</p>
      </div>
    );
  }

  if (persons.length === 0) {
    return (
      <div className="m-auto flex max-w-md flex-col items-start gap-4 p-6">
        <h1 className="font-titre text-3xl font-bold">L’arbre est encore vide</h1>
        {editor ? (
          <>
            <p>Commencez par une personne, vous ou un grand-parent. Vous ajouterez ensuite ses proches un par un.</p>
            <Link href="/persons/new" className="flex h-12 items-center rounded bg-petrole px-6 font-bold text-white hover:bg-petrole-fonce">
              Ajouter une personne
            </Link>
          </>
        ) : (
          <p>Les personnes apparaîtront ici dès qu’un éditeur les aura ajoutées.</p>
        )}
      </div>
    );
  }

  return <FamilyTree persons={persons} relationships={relationships} canEdit={editor} />;
}
