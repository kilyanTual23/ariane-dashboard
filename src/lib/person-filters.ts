/**
 * Filtres de la page Personnes, partagés entre le serveur (lecture de l'URL et
 * du cookie de mémorisation) et le client (barre d'outils).
 */

import { fieldsFromParam, fieldsToParam, sanitizeFields, type FieldFilters } from "./person-fields";

export type SortKey = "name" | "sosa" | "birth" | "death" | "filled" | "status";
export type ViewKey = "grille" | "liste" | "tableau";

export type FilterState = {
  query: string;
  status: string;
  sosaOnly: boolean;
  kinship: string;
  /** Cases vides, remplies ou dispensées : { pere: "vide" }. */
  fields: FieldFilters;
  surname: string;
  /** « M », « F » ou « ? » (non renseigné). */
  sex: string;
  /** Commune où un événement (naissance, mariage, décès) a eu lieu. */
  commune: string;
  /** Siècle de naissance : « 1700 » pour le XVIIIe. */
  century: string;
  /** Siècle de décès, même écriture. */
  deathCentury: string;
  /** Tranche de cases remplies, par sa borne basse : « 75 » pour 75 à 99 %. */
  completion: string;
  /** Génération Sosa : « 3 » pour les grands-parents. */
  generation: string;
  /** Branche de l'ascendance : paternelle ou maternelle. */
  branch: string;
  sort: SortKey;
  desc: boolean;
};

export const DEFAULT_FILTERS: FilterState = {
  query: "",
  status: "",
  sosaOnly: false,
  kinship: "",
  fields: {},
  surname: "",
  sex: "",
  commune: "",
  century: "",
  deathCentury: "",
  completion: "",
  generation: "",
  branch: "",
  sort: "name",
  desc: false,
};

export const CENTURIES = [
  { value: "1600", label: "XVIIe siècle et avant" },
  { value: "1700", label: "XVIIIe siècle" },
  { value: "1800", label: "XIXe siècle" },
  { value: "1900", label: "XXe siècle" },
  { value: "2000", label: "XXIe siècle" },
];

export const BRANCHES = [
  { value: "paternelle", label: "Branche paternelle" },
  { value: "maternelle", label: "Branche maternelle" },
];

export const SEXES = [
  { value: "M", label: "Homme" },
  { value: "F", label: "Femme" },
  { value: "?", label: "Non renseigné" },
];

export const COMPLETIONS = [
  { value: "0", label: "Moins de 25 %" },
  { value: "25", label: "25 à 49 %" },
  { value: "50", label: "50 à 74 %" },
  { value: "75", label: "75 à 99 %" },
  { value: "100", label: "100 %" },
];

export const SORTS: { key: SortKey; label: string; defaultDesc?: boolean }[] = [
  { key: "name", label: "Nom de famille" },
  { key: "sosa", label: "Numéro Sosa" },
  { key: "birth", label: "Année de naissance" },
  { key: "death", label: "Année de décès" },
  { key: "filled", label: "Cases remplies", defaultDesc: true },
  { key: "status", label: "Statut" },
];

/** L'ancien filtre « Il manque » (liens, cookies et vues enregistrées) → la case vide correspondante. */
const LEGACY_MISSING: Record<string, string> = {
  "Acte de naissance": "naissance-acte",
  "Acte de mariage": "mariage-acte",
  "Acte de décès": "deces-acte",
  Parents: "parents",
  "Date de naissance": "naissance-date",
  "Lieu de naissance": "naissance-lieu",
  "Date de décès": "deces-date",
};

function legacyFields(missing: unknown): FieldFilters {
  const key = typeof missing === "string" ? LEGACY_MISSING[missing] : undefined;
  return key ? { [key]: "vide" } : {};
}

export const VIEWS: ViewKey[] = ["grille", "liste", "tableau"];

export const filtersCookie = (slug: string) => `ariane-personnes-${slug}`;

const PARAM_KEYS = [
  "q", "statut", "sosa", "lien", "manquant", "champs", "nom", "sexe", "commune", "siecle", "deces", "cases", "gen",
  "branche", "tri", "ordre",
];

type Params = Record<string, string | string[] | undefined>;

function one(v: string | string[] | undefined) {
  return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
}

export function hasFilterParams(sp: Params) {
  return PARAM_KEYS.some((k) => sp[k] !== undefined);
}

export function filtersFromParams(sp: Params): FilterState {
  return sanitize({
    query: one(sp.q),
    status: one(sp.statut),
    sosaOnly: one(sp.sosa) === "1" || one(sp.sosa) === "true",
    kinship: one(sp.lien),
    missing: one(sp.manquant),
    fields: fieldsFromParam(one(sp.champs) ?? ""),
    surname: one(sp.nom),
    sex: one(sp.sexe),
    commune: one(sp.commune),
    century: one(sp.siecle),
    deathCentury: one(sp.deces),
    completion: one(sp.cases),
    generation: one(sp.gen),
    branch: one(sp.branche),
    sort: one(sp.tri) as SortKey | undefined,
    desc: one(sp.ordre) === "desc",
  });
}

export function filtersToParams(f: FilterState, view: ViewKey): URLSearchParams {
  const params = new URLSearchParams();
  if (view !== "grille") params.set("vue", view === "tableau" ? "kanban" : view);
  if (f.query.trim()) params.set("q", f.query.trim());
  if (f.status) params.set("statut", f.status);
  if (f.sosaOnly) params.set("sosa", "1");
  if (f.kinship) params.set("lien", f.kinship);
  const fields = fieldsToParam(f.fields);
  if (fields) params.set("champs", fields);
  if (f.surname) params.set("nom", f.surname);
  if (f.sex) params.set("sexe", f.sex);
  if (f.commune) params.set("commune", f.commune);
  if (f.century) params.set("siecle", f.century);
  if (f.deathCentury) params.set("deces", f.deathCentury);
  if (f.completion) params.set("cases", f.completion);
  if (f.generation) params.set("gen", f.generation);
  if (f.branch) params.set("branche", f.branch);
  if (f.sort !== "name") params.set("tri", f.sort);
  if (f.desc) params.set("ordre", "desc");
  return params;
}

export function parseView(v: string | string[] | undefined): ViewKey | null {
  const s = one(v);
  if (s === "kanban" || s === "tableau") return "tableau";
  if (s === "liste") return "liste";
  if (s === "grille") return "grille";
  return null;
}

/** Filtres venus de l'extérieur (cookie, vue enregistrée), y compris l'ancien « Il manque ». */
export type PartialFilters = Partial<FilterState> & { missing?: unknown };

/** Contenu du cookie de mémorisation : filtres + vue. */
export type StoredFilters = { f?: PartialFilters; v?: ViewKey };

export function parseStored(raw: string | undefined): StoredFilters {
  if (!raw) return {};
  try {
    const data = JSON.parse(decodeURIComponent(raw));
    return typeof data === "object" && data ? (data as StoredFilters) : {};
  } catch {
    return {};
  }
}

export function sanitize(partial: PartialFilters | undefined): FilterState {
  const f: PartialFilters = partial ?? {};
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    query: text(f.query),
    status: text(f.status),
    sosaOnly: Boolean(f.sosaOnly),
    kinship: text(f.kinship),
    fields: { ...legacyFields(f.missing), ...sanitizeFields(f.fields) },
    surname: text(f.surname),
    sex: text(f.sex),
    commune: text(f.commune),
    century: text(f.century),
    deathCentury: text(f.deathCentury),
    completion: text(f.completion),
    generation: text(f.generation),
    branch: text(f.branch),
    sort: SORTS.find((s) => s.key === f.sort)?.key ?? DEFAULT_FILTERS.sort,
    desc: Boolean(f.desc),
  };
}

export function countActiveFilters(f: FilterState) {
  const others = [
    f.sosaOnly, f.kinship, f.surname, f.sex, f.commune, f.century, f.deathCentury, f.completion, f.generation, f.branch,
  ];
  return Object.keys(f.fields).length + others.filter(Boolean).length;
}
