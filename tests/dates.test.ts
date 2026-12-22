import assert from "node:assert/strict";
import { test } from "node:test";
import { lifeSentence } from "../src/lib/utils";

const today = new Date("2026-12-22T12:00:00Z");
const say = (birthDate: string | null, deathDate: string | null, birthPrecision?: "DAY" | "MONTH" | "YEAR", deathPrecision?: "DAY" | "MONTH" | "YEAR") =>
  lifeSentence({ birthDate, deathDate, birthPrecision, deathPrecision }, today);

test("une année seule n'est jamais affichée comme un 1er janvier", () => {
  assert.equal(say("1821-01-01", "1869-01-01", "YEAR", "YEAR"), "Naissance en 1821, décès en 1869, à environ 48 ans");
  assert.equal(say("1959-03-01", null, "MONTH"), "Naissance en mars 1959, environ 67 ans");
});

test("dates complètes, et pas d'âge pour quelqu'un né il y a deux siècles", () => {
  assert.equal(say("1965-12-23", null), "Naissance le 23 décembre 1965, 60 ans");
  assert.equal(say("1844-06-05", null), "Naissance le 5 juin 1844");
  assert.equal(say(null, null), "Date de naissance inconnue");
});
