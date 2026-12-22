import type { Person, Relationship } from "../src/types";

export interface TestFamily {
  persons: Person[];
  relationships: Relationship[];
}

type Row = [id: string, firstName: string, lastName: string, birth: string | null, death: string | null];

function assemble(rows: Row[], couples: [string, string, string[]][]): TestFamily {
  const relationships: Relationship[] = [];
  const add = (personId: string, type: Relationship["type"], relatedPersonId: string) =>
    relationships.push({ id: `rel${relationships.length}`, personId, relatedPersonId, type, partnerId: null, createdAt: "" });
  for (const [a, b, kids] of couples) {
    add(a, "PARTNER", b);
    add(b, "PARTNER", a);
    for (const k of kids) {
      for (const p of [a, b]) {
        add(k, "PARENT", p);
        add(p, "CHILD", k);
      }
    }
  }
  const iso = (d: string | null) => (d ? `${d}T00:00:00.000Z` : null);
  return {
    persons: rows.map(([id, firstName, lastName, birth, death]) => ({
      id, firstName, lastName, birthDate: iso(birth), deathDate: iso(death), createdAt: "", updatedAt: "",
    })),
    relationships,
  };
}

export const DUPONT = assemble(
  [
    ["henri", "Henri", "Martin", "1938-05-04", "2015-02-19"],
    ["odile", "Odile", "Martin", "1941-08-27", null],
    ["jean", "Jean", "Dupont", "1940-03-15", null],
    ["marie", "Marie", "Dupont", "1943-07-22", "2010-11-30"],
    ["claire", "Claire", "Martin", "1968-09-05", null],
    ["pierre", "Pierre", "Dupont", "1965-01-10", null],
    ["nadia", "Nadia", "Keller", "1972-04-02", null],
    ["helene", "Hélène", "Dupont", "1969-10-11", null],
    ["marc", "Marc", "Rochat", "1967-06-30", null],
    ["lucas", "Lucas", "Dupont", "1990-06-20", null],
    ["ines", "Inès", "Moreau", "1991-02-14", null],
    ["sophie", "Sophie", "Dupont", "1993-12-03", null],
    ["emma", "Emma", "Dupont", "2004-05-18", null],
    ["theo", "Théo", "Rochat", "1998-03-09", null],
    ["julie", "Julie", "Rochat", "2001-11-21", null],
    ["noe", "Noé", "Dupont", "2019-04-07", null],
    ["lina", "Lina", "Dupont", "2022-08-16", null],
  ],
  [
    ["henri", "odile", ["claire"]],
    ["jean", "marie", ["pierre", "helene"]],
    ["claire", "pierre", ["lucas", "sophie"]],
    ["pierre", "nadia", ["emma"]],
    ["helene", "marc", ["theo", "julie"]],
    ["lucas", "ines", ["noe", "lina"]],
  ]
);

export function largeFamily(size: number): TestFamily {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const names = ["Anne", "Paul", "Louise", "Jules", "Rose", "Léon", "Alice", "Hugo", "Zoé", "Marius"];
  const rows: Row[] = [];
  const couples: [string, string, string[]][] = [];
  const add = (lastName: string, year: number) => {
    const id = `g${rows.length}`;
    rows.push([id, names[Math.floor(random() * names.length)], lastName, `${year}-06-15`, year < 1940 ? `${year + 76}-01-05` : null]);
    return id;
  };
  let current = [{ id: add("Favre", 1850), year: 1850 }];
  while (rows.length < size) {
    const next: typeof current = [];
    for (const p of current) {
      const marriages = random() < 0.15 ? 2 : 1;
      for (let m = 0; m < marriages && rows.length < size - 1; m++) {
        const spouse = add(["Blanc", "Rey", "Monnier", "Girard"][Math.floor(random() * 4)], p.year + 2);
        const kids: string[] = [];
        for (let k = 1 + Math.floor(random() * 4); k > 0 && rows.length < size; k--) {
          const year = p.year + 24 + m * 8 + k * 2;
          const id = add("Favre", year);
          kids.push(id);
          next.push({ id, year });
        }
        couples.push([p.id, spouse, kids]);
      }
    }
    if (!next.length) break;
    current = next;
  }
  return assemble(rows, couples);
}
