import type { DatePrecision, Person, Role } from "@/types";

export function canEdit(role: Role | undefined): boolean {
  return role === "ADMIN" || role === "EDITOR";
}

export function canAdmin(role: Role | undefined): boolean {
  return role === "ADMIN";
}

export function cn(...classes: (string | undefined | false | null)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function fullName(p: { firstName: string; lastName: string }): string {
  return `${p.firstName} ${p.lastName}`;
}

export function normalize(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

type Life = Pick<Person, "birthDate" | "deathDate" | "birthPrecision" | "deathPrecision">;

export function lifeYears({ birthDate, deathDate }: Life): string {
  const birth = birthDate?.slice(0, 4);
  const death = deathDate?.slice(0, 4);
  if (death) return `${birth ?? "?"} – ${death}`;
  return birth ?? "Date inconnue";
}

function dateText(iso: string, precision: DatePrecision = "DAY"): string {
  return new Date(iso).toLocaleDateString("fr-FR", {
    ...(precision === "DAY" && { day: "numeric" }),
    ...(precision !== "YEAR" && { month: "long" }),
    year: "numeric",
    timeZone: "UTC",
  });
}

const on = (iso: string, precision: DatePrecision = "DAY") =>
  `${precision === "DAY" ? "le" : "en"} ${dateText(iso, precision)}`;

// Au-delà, sans date de décès connue, afficher un âge serait trompeur.
const MAX_AGE = 105;

export function lifeSentence(person: Life, today = new Date()): string {
  const { birthDate, deathDate, birthPrecision = "DAY", deathPrecision = "DAY" } = person;
  if (!birthDate) return deathDate ? `Décès ${on(deathDate, deathPrecision)}` : "Date de naissance inconnue";

  const end = deathDate ?? today.toISOString();
  const exact = birthPrecision === "DAY" && (!deathDate || deathPrecision === "DAY");
  const years = Number(end.slice(0, 4)) - Number(birthDate.slice(0, 4));
  const age = years - (exact && end.slice(5, 10) < birthDate.slice(5, 10) ? 1 : 0);
  const text = `${exact ? "" : "environ "}${age} ${age > 1 ? "ans" : "an"}`;

  if (!deathDate) {
    const birth = `Naissance ${on(birthDate, birthPrecision)}`;
    return age > MAX_AGE ? birth : `${birth}, ${text}`;
  }
  if (birthPrecision === "DAY" && deathPrecision === "DAY") {
    const [from, to] = [dateText(birthDate), dateText(deathDate)];
    return from === to ? `Naissance et décès le ${from}` : `Du ${from} au ${to}, à ${text}`;
  }
  return `Naissance ${on(birthDate, birthPrecision)}, décès ${on(deathDate, deathPrecision)}, à ${text}`;
}
