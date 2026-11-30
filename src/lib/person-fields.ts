/**
 * Les cases d'une fiche, une par une : vide, remplie ou dispensée. Le serveur
 * calcule l'état de chaque case, la page Personnes filtre dessus.
 */

import { parentSlots } from "./parents";
import type { Person } from "./types";

export type FieldState = "vide" | "rempli" | "dispense";

type FieldDef = {
  key: string;
  label: string;
  /** Vrai si la case peut être dispensée (acte ignoré, personne vivante, célibataire…). */
  canSkip?: boolean;
};

type FieldGroup = {
  id: string;
  title: string;
  /** Vrai : des questions oui / non plutôt que des cases à remplir. */
  isFact?: boolean;
  fields: readonly FieldDef[];
};

const event = (key: string, name: string): FieldDef[] => [
  { key: `${key}-date`, label: `Date ${name}`, canSkip: true },
  { key: `${key}-lieu`, label: `Lieu ${name}`, canSkip: true },
  { key: `${key}-acte`, label: `Acte ${name}`, canSkip: true },
];

export const FIELD_GROUPS: readonly FieldGroup[] = [
  {
    id: "famille",
    title: "Famille",
    fields: [
      { key: "pere", label: "Père", canSkip: true },
      { key: "mere", label: "Mère", canSkip: true },
      { key: "parents", label: "Au moins un parent" },
      { key: "conjoint", label: "Conjoint", canSkip: true },
      { key: "enfants", label: "Enfants" },
      { key: "fratrie", label: "Frères et sœurs" },
    ],
  },
  { id: "naissance", title: "Naissance", fields: event("naissance", "de naissance") },
  { id: "mariage", title: "Mariage", fields: event("mariage", "de mariage") },
  { id: "deces", title: "Décès", fields: event("deces", "de décès") },
  {
    id: "identite",
    title: "Identité",
    fields: [
      { key: "prenoms", label: "Prénoms" },
      { key: "nom", label: "Nom de famille" },
      { key: "sexe", label: "Sexe" },
      { key: "metier", label: "Métier" },
      { key: "notes", label: "Notes" },
      { key: "sosa", label: "Numéro Sosa" },
    ],
  },
  {
    id: "situation",
    title: "Situation et suivi",
    isFact: true,
    fields: [
      { key: "vivant", label: "Vivant" },
      { key: "celibataire", label: "Célibataire" },
      { key: "remarie", label: "Plusieurs unions" },
      { key: "estimee", label: "Naissance estimée" },
      { key: "tache", label: "Tâche en cours ou à faire" },
      { key: "incoherence", label: "Incohérence de dates" },
    ],
  },
];

const FIELDS = FIELD_GROUPS.flatMap((g) => g.fields.map((f) => ({ ...f, isFact: Boolean(g.isFact) })));
const INDEX = new Map(FIELDS.map((f, i) => [f.key, i]));

/** Les états proposés pour une case ; pour une question, « rempli » se lit oui et « vide » se lit non. */
export function fieldOptions(def: FieldDef, isFact = false): { value: FieldState; label: string }[] {
  if (isFact) {
    return [
      { value: "rempli", label: "Oui" },
      { value: "vide", label: "Non" },
    ];
  }
  return [
    { value: "vide", label: "Vide" },
    { value: "rempli", label: "Rempli" },
    ...(def.canSkip ? [{ value: "dispense" as const, label: "Dispensé" }] : []),
  ];
}

/** Filtres sur les cases : seulement celles qu'on a choisies. */
export type FieldFilters = Record<string, FieldState>;

/** Ne garde que les cases et les états connus (URL, cookie et vues enregistrées). */
export function sanitizeFields(raw: unknown): FieldFilters {
  const out: FieldFilters = {};
  if (typeof raw !== "object" || !raw) return out;
  for (const def of FIELDS) {
    const value = (raw as Record<string, unknown>)[def.key];
    if (fieldOptions(def, def.isFact).some((o) => o.value === value)) out[def.key] = value as FieldState;
  }
  return out;
}

/** « pere:vide,mere:rempli » ⇄ filtres. */
export function fieldsToParam(fields: FieldFilters) {
  return FIELDS.flatMap((f) => (fields[f.key] ? [`${f.key}:${fields[f.key]}`] : [])).join(",");
}

export function fieldsFromParam(param: string): FieldFilters {
  return sanitizeFields(Object.fromEntries(param.split(",").map((part) => part.split(":"))));
}

/** Étiquette d'un filtre actif : « Père : vide », « Vivant : oui ». */
export function activeFields(fields: FieldFilters) {
  return FIELDS.flatMap((f) => {
    const option = fieldOptions(f, f.isFact).find((o) => o.value === fields[f.key]);
    return option ? [{ key: f.key, label: `${f.label} : ${option.label.toLowerCase()}` }] : [];
  });
}

/* Une lettre par case, dans l'ordre de FIELDS : la page ne transporte qu'une courte chaîne par fiche. */
const LETTERS: Record<FieldState, string> = { vide: "v", rempli: "r", dispense: "d" };

export function hasFieldState(states: string, key: string, state: FieldState) {
  return states[INDEX.get(key) ?? -1] === LETTERS[state];
}

export function encodeFieldStates(
  p: Person,
  { hasOpenTask, hasAnomaly }: { hasOpenTask: boolean; hasAnomaly: boolean },
): string {
  const is = (ok: unknown): FieldState => (ok ? "rempli" : "vide");
  const text = (v: string | null | undefined) => is(v?.trim());
  // Même règle que la jauge de la fiche : ni remplie ni manquante, la case est dispensée.
  const cell = (label: string): FieldState =>
    p.completion.filled.includes(label) ? "rempli" : p.completion.missing.includes(label) ? "vide" : "dispense";

  const { father, mother } = parentSlots(p.parents);
  const hasSpouse = p.unions.some((u) => u.spouse);

  const states: Record<string, FieldState> = {
    pere: father,
    mere: mother,
    parents: is(p.parents.length),
    conjoint: hasSpouse ? "rempli" : p.is_unmarried ? "dispense" : "vide",
    enfants: is(p.children.length),
    fratrie: is(p.siblings.length),
    "naissance-date": cell("Date de naissance"),
    "naissance-lieu": cell("Lieu de naissance"),
    "naissance-acte": cell("Acte de naissance"),
    "mariage-date": cell("Date de mariage"),
    "mariage-lieu": cell("Lieu de mariage"),
    "mariage-acte": cell("Acte de mariage"),
    "deces-date": cell("Date de décès"),
    "deces-lieu": cell("Lieu de décès"),
    "deces-acte": cell("Acte de décès"),
    prenoms: text(p.given_names),
    nom: text(p.surname),
    sexe: is(p.sex),
    metier: text(p.occupation),
    notes: text(p.notes),
    sosa: is(p.sosa),
    vivant: is(p.is_living),
    celibataire: is(p.is_unmarried),
    remarie: is(p.unions.length > 1),
    estimee: is(p.birth_year_estimated),
    tache: is(hasOpenTask),
    incoherence: is(hasAnomaly),
  };
  return FIELDS.map((f) => LETTERS[states[f.key]]).join("");
}
