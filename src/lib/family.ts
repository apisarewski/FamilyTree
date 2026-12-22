import type { Person, Relationship } from "@/types";

export interface Union {
  id: string;
  parentIds: string[];
  childIds: string[];
  color: string;
}

export interface Family {
  persons: Map<string, Person>;
  parentsOf: Map<string, string[]>;
  unionsOf: Map<string, Union[]>;
  birthUnionOf: Map<string, Union>;
  unions: Union[];
}

export const UNION_COLORS = ["#0B7A75", "#C26A00", "#93306F", "#2D5FB8", "#4B6B1F", "#5B7286"];

const unionKey = (parentIds: string[]) => [...parentIds].sort().join("+");

export function buildFamily(persons: Person[], relationships: Relationship[]): Family {
  const byId = new Map(persons.map((p) => [p.id, p]));
  const parentSets = new Map<string, Set<string>>();

  const addParent = (childId: string, parentId: string | null) => {
    if (!parentId || parentId === childId || !byId.has(childId) || !byId.has(parentId)) return;
    const set = parentSets.get(childId) ?? new Set<string>();
    if (set.size < 2) set.add(parentId);
    parentSets.set(childId, set);
  };

  const parentLinks = relationships
    .filter((r) => r.type !== "PARTNER")
    .map((r) =>
      r.type === "PARENT"
        ? { childId: r.personId, parentId: r.relatedPersonId, otherId: r.partnerId }
        : { childId: r.relatedPersonId, parentId: r.personId, otherId: r.partnerId }
    );
  for (const l of parentLinks) addParent(l.childId, l.parentId);
  // partnerId désigne l'autre parent quand celui-ci n'a pas de lien direct avec l'enfant.
  for (const l of parentLinks) addParent(l.childId, l.otherId);

  const unions = new Map<string, Union>();
  const getUnion = (parentIds: string[]) => {
    const id = unionKey(parentIds);
    let union = unions.get(id);
    if (!union) {
      union = { id, parentIds, childIds: [], color: "" };
      unions.set(id, union);
    }
    return union;
  };

  for (const r of relationships) {
    if (r.type !== "PARTNER" || r.personId === r.relatedPersonId) continue;
    if (byId.has(r.personId) && byId.has(r.relatedPersonId)) {
      getUnion([r.personId, r.relatedPersonId]);
    }
  }

  const parentsOf = new Map<string, string[]>();
  const birthUnionOf = new Map<string, Union>();
  for (const [childId, set] of parentSets) {
    const parentIds = [...set];
    parentsOf.set(childId, parentIds);
    const union = getUnion(parentIds);
    union.childIds.push(childId);
    birthUnionOf.set(childId, union);
  }

  const birth = (id: string) => byId.get(id)?.birthDate ?? "9999";
  for (const u of unions.values()) {
    u.childIds.sort((a, b) => birth(a).localeCompare(birth(b)));
  }

  const firstBirth = (u: Union) => (u.childIds.length ? birth(u.childIds[0]) : "9999");
  const list = [...unions.values()].sort((a, b) => firstBirth(a).localeCompare(firstBirth(b)));

  const unionsOf = new Map<string, Union[]>();
  for (const u of list) {
    for (const id of u.parentIds) unionsOf.set(id, [...(unionsOf.get(id) ?? []), u]);
  }
  // Couleurs attribuées en rotation, fratrie par fratrie : les unions voisines dans l'arbre diffèrent.
  let next = 0;
  const paint = (u: Union) => {
    if (u.color) return;
    const taken = new Set(u.parentIds.flatMap((id) => unionsOf.get(id)!.map((x) => x.color).filter(Boolean)));
    if (taken.size < UNION_COLORS.length) while (taken.has(UNION_COLORS[next % UNION_COLORS.length])) next++;
    u.color = UNION_COLORS[next++ % UNION_COLORS.length];
  };
  const roots = list.filter((u) => u.parentIds.every((id) => !parentsOf.has(id)));
  const seen = new Set<Union>();
  for (const u of [...roots, ...list]) {
    const branch = [u];
    while (branch.length) {
      const current = branch.shift()!;
      if (seen.has(current)) continue;
      seen.add(current);
      paint(current);
      branch.push(...current.childIds.flatMap((id) => unionsOf.get(id) ?? []));
    }
  }

  return { persons: byId, parentsOf, unionsOf, birthUnionOf, unions: list };
}

export function relativesOf(family: Family, id: string): Set<string> {
  const near = new Set(family.parentsOf.get(id) ?? []);
  for (const u of family.unionsOf.get(id) ?? []) {
    for (const x of [...u.parentIds, ...u.childIds]) near.add(x);
  }
  near.delete(id);
  return near;
}

export function descendantsOf(family: Family, union: Union): Set<string> {
  const found = new Set<string>();
  const queue = [...union.childIds];
  while (queue.length) {
    const id = queue.pop()!;
    if (found.has(id)) continue;
    found.add(id);
    for (const u of family.unionsOf.get(id) ?? []) queue.push(...u.childIds);
  }
  return found;
}

/** Personnes encore visibles une fois les descendances des unions repliées masquées. */
export function visiblePersons(family: Family, folded: ReadonlySet<string>): Set<string> {
  const foldedUnions = family.unions.filter((u) => folded.has(u.id));
  const hidden = new Set(foldedUnions.flatMap((u) => [...descendantsOf(family, u)]));
  if (hidden.size === 0) return new Set(family.persons.keys());

  const visible = new Set<string>();
  const walk = (start: string, blocked: Set<string>) => {
    const seen = new Set<string>();
    const queue = [start];
    while (queue.length) {
      const id = queue.pop()!;
      if (seen.has(id) || blocked.has(id)) continue;
      seen.add(id);
      queue.push(...relativesOf(family, id));
    }
    return seen;
  };

  for (const u of foldedUnions) {
    // Union elle-même à l'intérieur d'une branche repliée : son conjoint non plus n'est pas visible.
    if (u.parentIds.some((id) => hidden.has(id))) continue;
    for (const id of u.parentIds) {
      if (!visible.has(id)) walk(id, hidden).forEach((x) => visible.add(x));
    }
  }
  const touched = new Set<string>();
  for (const u of foldedUnions) {
    if (!touched.has(u.parentIds[0])) walk(u.parentIds[0], new Set()).forEach((x) => touched.add(x));
  }
  for (const id of family.persons.keys()) if (!touched.has(id)) visible.add(id);
  return visible;
}

/** Personne affichée à l'ouverture : celle qui a le plus de proches directs. */
export function mostConnected(family: Family): string | null {
  let best: string | null = null;
  let score = -1;
  for (const id of family.persons.keys()) {
    const s = relativesOf(family, id).size;
    if (s > score) [best, score] = [id, s];
  }
  return best;
}

/** Rouvre juste ce qu'il faut pour voir une personne avec ses parents et ses partenaires. */
export function unfoldFor(family: Family, folded: ReadonlySet<string>, id: string): ReadonlySet<string> {
  if (folded.size === 0) return folded;
  const needed = [
    id,
    ...(family.parentsOf.get(id) ?? []),
    ...(family.unionsOf.get(id) ?? []).flatMap((u) => u.parentIds),
  ];
  const blocking = family.unions.filter((u) => {
    if (!folded.has(u.id)) return false;
    const hidden = descendantsOf(family, u);
    return needed.some((x) => hidden.has(x));
  });
  if (blocking.length === 0) return folded;
  const next = new Set(folded);
  blocking.forEach((u) => next.delete(u.id));
  return next;
}
