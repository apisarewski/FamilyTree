import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import type { DatePrecision, RelationshipType } from "../src/types";

interface FamilyFile {
  persons: {
    id: string;
    firstName: string;
    lastName: string;
    birthDate?: string;
    deathDate?: string;
    birthPrecision?: DatePrecision;
    deathPrecision?: DatePrecision;
  }[];
  relationships: { personId: string; relatedPersonId: string; type: RelationshipType }[];
}

const args = process.argv.slice(2);
const path = args.find((a) => !a.startsWith("--"));
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

async function main() {
  if (!path) throw new Error("Indiquez le fichier : npm run db:import -- donnees/famille.json");
  const { persons, relationships }: FamilyFile = JSON.parse(readFileSync(path, "utf8"));
  const ids = persons.map((p) => p.id);

  const others = await prisma.person.count({ where: { id: { notIn: ids } } });
  if (others > 0 && !args.includes("--ajouter")) {
    throw new Error(
      `L'arbre contient déjà ${others} autre(s) personne(s). Rien n'a été importé. Relancez avec --ajouter pour compléter l'arbre existant.`
    );
  }

  const [people, links] = await prisma.$transaction([
    prisma.person.createMany({
      skipDuplicates: true,
      data: persons.map((p) => ({
        id: p.id,
        firstName: p.firstName,
        lastName: p.lastName,
        birthDate: p.birthDate ? new Date(p.birthDate) : null,
        deathDate: p.deathDate ? new Date(p.deathDate) : null,
        birthPrecision: p.birthPrecision ?? "DAY",
        deathPrecision: p.deathPrecision ?? "DAY",
      })),
    }),
    prisma.relationship.createMany({
      skipDuplicates: true,
      data: relationships.map(({ personId, relatedPersonId, type }) => ({ personId, relatedPersonId, type })),
    }),
  ]);
  console.log(`${people.count} personnes et ${links.count} liens ajoutés.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
