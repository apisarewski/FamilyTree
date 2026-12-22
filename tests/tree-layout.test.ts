import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFamily, unfoldFor, visiblePersons } from "../src/lib/family";
import { buildTreeLayout, computeGenerations, initialFolds, CARD_HEIGHT } from "../src/lib/tree-layout";
import type { Person, Relationship, RelationshipType } from "../src/types";
import { DUPONT, largeFamily } from "./families";

const person = (id: string, year?: number): Person => ({
  id, firstName: id, lastName: "Test", birthDate: year ? `${year}-01-01T00:00:00.000Z` : null,
  deathDate: null, createdAt: "", updatedAt: "",
});
let n = 0;
const rel = (personId: string, type: RelationshipType, relatedPersonId: string, partnerId: string | null = null): Relationship =>
  ({ id: `r${n++}`, personId, relatedPersonId, type, partnerId, createdAt: "" });

function check(persons: Person[], rels: Relationship[], folded = new Set<string>()) {
  const family = buildFamily(persons, rels);
  const layout = buildTreeLayout(family, visiblePersons(family, folded));
  const columns = new Map<number, number[]>();
  for (const c of layout.cards) {
    assert.ok(Number.isFinite(c.x) && Number.isFinite(c.y));
    columns.set(c.x, [...(columns.get(c.x) ?? []), c.y]);
  }
  for (const ys of columns.values()) {
    ys.sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) assert.ok(ys[i] - ys[i - 1] >= CARD_HEIGHT, "cartes superposées");
  }
  return { family, layout, x: (id: string) => layout.cards.find((c) => c.id === id)!.x };
}

test("un partenaire sans parents connus reste dans la génération de son couple", () => {
  const { x } = check(DUPONT.persons, DUPONT.relationships);
  assert.equal(x("nadia"), x("pierre"));
  assert.equal(x("ines"), x("lucas"));
  assert.ok(x("jean") < x("pierre") && x("pierre") < x("lucas") && x("lucas") < x("noe"));
});

test("les parents d'un partenaire arrivé tard se placent juste avant lui", () => {
  const { x } = check(
    ["a", "b", "c", "d", "mere"].map((id) => person(id)),
    [rel("b", "PARENT", "a"), rel("c", "PARENT", "b"), rel("c", "PARTNER", "d"), rel("d", "PARENT", "mere")]
  );
  assert.equal(x("mere"), x("b"));
});

test("les demi-frères partent d'unions distinctes et de couleurs différentes", () => {
  const { family } = check(DUPONT.persons, DUPONT.relationships);
  const unions = family.unionsOf.get("pierre")!;
  assert.deepEqual(unions.map((u) => u.childIds), [["lucas", "sophie"], ["emma"]]);
  assert.notEqual(unions[0].color, unions[1].color);
});

test("partnerId suffit à désigner l'autre parent", () => {
  const family = buildFamily(["a", "b", "c"].map((id) => person(id)), [rel("c", "PARENT", "a", "b"), rel("a", "CHILD", "c", "b")]);
  assert.deepEqual(family.parentsOf.get("c"), ["a", "b"]);
});

test("replier une union masque ses descendants, leurs partenaires, et rien d'autre", () => {
  const family = buildFamily(DUPONT.persons, DUPONT.relationships);
  const union = family.unionsOf.get("claire")![0];
  const visible = visiblePersons(family, new Set([union.id]));
  for (const id of ["lucas", "ines", "sophie", "noe", "lina"]) assert.ok(!visible.has(id), id);
  for (const id of ["pierre", "claire", "emma", "henri", "theo"]) assert.ok(visible.has(id), id);
  check(DUPONT.persons, DUPONT.relationships, new Set([union.id]));
});

test("données incohérentes : ne plante pas", () => {
  check([], []);
  check([person("seul")], []);
  check(["a", "b"].map((id) => person(id)), [rel("a", "PARENT", "b"), rel("b", "PARENT", "a")]);
  const { x } = check(["a", "b", "c"].map((id) => person(id)), [rel("b", "PARENT", "a"), rel("a", "PARTNER", "b"), rel("c", "PARENT", "a"), rel("c", "PARENT", "b")]);
  assert.ok(x("a") < x("b") && x("b") < x("c"));
});

test("500 personnes : ordre des générations respecté, en temps raisonnable", () => {
  const { persons, relationships } = largeFamily(500);
  const start = performance.now();
  const { family } = check(persons, relationships);
  assert.ok(performance.now() - start < 1500, `${performance.now() - start} ms`);
  const gens = computeGenerations(family, persons.map((p) => p.id));
  for (const [child, parents] of family.parentsOf) {
    for (const p of parents) assert.ok(gens.get(p)! < gens.get(child)!);
  }
});

test("une grande famille s'ouvre sur ses premières générations, une petite en entier", () => {
  const large = largeFamily(500);
  const family = buildFamily(large.persons, large.relationships);
  const visible = visiblePersons(family, initialFolds(family));
  assert.ok(visible.size > 10 && visible.size <= 130, String(visible.size));
  assert.ok(visible.has("g0"));
  assert.equal(initialFolds(buildFamily(DUPONT.persons, DUPONT.relationships)).size, 0);
});

test("chaque personne d'une grande famille est visible avec ses parents et partenaires quand on la choisit", () => {
  const large = largeFamily(300);
  const family = buildFamily(large.persons, large.relationships);
  const folds = initialFolds(family);
  for (const { id } of large.persons) {
    const visible = visiblePersons(family, unfoldFor(family, folds, id));
    const partners = (family.unionsOf.get(id) ?? []).flatMap((u) => u.parentIds);
    for (const x of [id, ...(family.parentsOf.get(id) ?? []), ...partners]) assert.ok(visible.has(x), `${x} pour ${id}`);
  }
});
