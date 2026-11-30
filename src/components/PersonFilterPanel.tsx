"use client";

import { useMemo, useState } from "react";

import { IconChevronDown, IconStar } from "@/components/icons";
import type { GridPerson } from "@/components/PersonExplorer";
import { Toggle } from "@/components/Toggle";
import { buttonClass } from "@/components/ui";
import { FIELD_GROUPS, fieldOptions, hasFieldState, type FieldFilters } from "@/lib/person-fields";
import {
  BRANCHES,
  CENTURIES,
  COMPLETIONS,
  countActiveFilters,
  DEFAULT_FILTERS,
  SEXES,
  type FilterState,
} from "@/lib/person-filters";
import { KINSHIPS } from "@/lib/types";

const collator = new Intl.Collator("fr", { sensitivity: "base" });

/** Valeurs d'une liste déroulante tirées des fiches, avec leur nombre. */
function tally(people: GridPerson[], valuesOf: (p: GridPerson) => string[]): [string, number][] {
  const count = new Map<string, number>();
  for (const p of people) for (const v of valuesOf(p)) count.set(v, (count.get(v) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => collator.compare(a[0], b[0]));
}

/**
 * Les filtres de la page Personnes : menu déroulant sur ordinateur, tiroir sur téléphone.
 * `base` : les fiches qui passent tous les filtres sauf ceux des cases, pour compter chaque choix.
 */
export function PersonFilterPanel({
  people,
  base,
  filters,
  update,
  resultCount,
}: {
  people: GridPerson[];
  base: GridPerson[];
  filters: FilterState;
  update: (patch: Partial<FilterState>) => void;
  resultCount: number;
}) {
  // Communes les plus fréquentes d'abord ; noms de famille par ordre alphabétique.
  const communes = useMemo(() => tally(people, (p) => p.communes).sort((a, b) => b[1] - a[1]), [people]);
  const surnames = useMemo(() => tally(people, (p) => (p.surname.trim() ? [p.surname.trim()] : [])), [people]);
  const maxGeneration = useMemo(() => Math.max(0, ...people.map((p) => p.generation ?? 0)), [people]);
  const activeCount = countActiveFilters(filters);

  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center justify-between gap-3 text-ui">
        <span className="flex items-center gap-2">
          <IconStar size={14} className="text-fg-subtle" />
          Ancêtres directs (Sosa) uniquement
        </span>
        <Toggle checked={filters.sosaOnly} onChange={(v) => update({ sosaOnly: v })} />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <Select
          label="Génération"
          value={filters.generation}
          onChange={(generation) => update({ generation })}
          all="Toutes"
          disabled={!maxGeneration}
          options={Array.from({ length: maxGeneration }, (_, i) => ({ value: String(i + 1), label: `G${i + 1}` }))}
        />
        <Select
          label="Branche"
          value={filters.branch}
          onChange={(branch) => update({ branch })}
          all="Les deux"
          disabled={!maxGeneration}
          options={BRANCHES}
        />
        <Select
          label="Nom de famille"
          value={filters.surname}
          onChange={(surname) => update({ surname })}
          all="Tous"
          options={surnames.map(([s, n]) => ({ value: s, label: `${s} (${n})` }))}
        />
        <Select label="Sexe" value={filters.sex} onChange={(sex) => update({ sex })} all="Tous" options={SEXES} />
        <Select
          label="Commune"
          value={filters.commune}
          onChange={(commune) => update({ commune })}
          all="Toutes"
          options={communes.map(([c, n]) => ({ value: c, label: `${c} (${n})` }))}
        />
        <Select
          label="Lien de parenté"
          value={filters.kinship}
          onChange={(kinship) => update({ kinship })}
          all="Tous"
          options={KINSHIPS.map((k) => ({ value: k, label: k }))}
        />
        <Select
          label="Époque de naissance"
          value={filters.century}
          onChange={(century) => update({ century })}
          all="Toute époque"
          options={CENTURIES}
        />
        <Select
          label="Époque de décès"
          value={filters.deathCentury}
          onChange={(deathCentury) => update({ deathCentury })}
          all="Toute époque"
          options={CENTURIES}
        />
        <Select
          label="Cases remplies"
          value={filters.completion}
          onChange={(completion) => update({ completion })}
          all="Peu importe"
          options={COMPLETIONS}
        />
      </div>

      <div className="divide-y divide-border border-y border-border">
        {FIELD_GROUPS.map((group) => (
          <FieldGroupSection
            key={group.id}
            group={group}
            base={base}
            fields={filters.fields}
            onChange={(fields) => update({ fields })}
          />
        ))}
      </div>

      <div className="flex min-h-7 items-center justify-between gap-3">
        <span className="num text-xs text-fg-subtle">
          {resultCount} fiche{resultCount > 1 ? "s" : ""}
        </span>
        {activeCount > 0 && (
          <button
            type="button"
            onClick={() =>
              update({
                ...DEFAULT_FILTERS,
                query: filters.query,
                status: filters.status,
                sort: filters.sort,
                desc: filters.desc,
              })
            }
            className={buttonClass("quiet", "-mr-1", "sm")}
          >
            Réinitialiser les filtres
          </button>
        )}
      </div>
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  all,
  options,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  all: string;
  options: { value: string; label: string }[];
  disabled?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span className="label">{label}</span>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        <option value="">{all}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function FieldGroupSection({
  group,
  base,
  fields,
  onChange,
}: {
  group: (typeof FIELD_GROUPS)[number];
  base: GridPerson[];
  fields: FieldFilters;
  onChange: (fields: FieldFilters) => void;
}) {
  const active = group.fields.filter((f) => fields[f.key]).length;
  const [open, setOpen] = useState(active > 0 || group.id === "famille");

  return (
    <section>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-full items-center gap-2 text-left text-ui font-medium max-sm:h-11"
      >
        <span className="flex-1">{group.title}</span>
        {active > 0 && (
          <span className="num flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[0.625rem] text-accent-fg">
            {active}
          </span>
        )}
        <IconChevronDown size={14} className={`text-fg-subtle transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="flex flex-col gap-1.5 pb-3">
          {group.fields.map((def) => {
            // Chaque choix annonce combien de fiches il laisserait, compte tenu des autres cases choisies.
            const others = Object.entries(fields).filter(([key]) => key !== def.key);
            const pool = base.filter((p) => others.every(([key, state]) => hasFieldState(p.states, key, state)));
            return (
              <div key={def.key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="text-xs text-fg-muted">{def.label}</span>
                <div
                  role="group"
                  aria-label={def.label}
                  className="flex rounded-lg border border-border bg-surface-2/70 p-0.5"
                >
                  {fieldOptions(def, group.isFact).map((option) => {
                    const selected = fields[def.key] === option.value;
                    const count = pool.filter((p) => hasFieldState(p.states, def.key, option.value)).length;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          const next = { ...fields };
                          if (selected) delete next[def.key];
                          else next[def.key] = option.value;
                          onChange(next);
                        }}
                        className={`flex h-6 items-center gap-1 rounded-md px-2 text-2xs transition-colors max-sm:h-8 ${
                          selected
                            ? "bg-accent font-medium text-accent-fg"
                            : count
                              ? "text-fg-muted hover:bg-surface hover:text-fg"
                              : "text-fg-subtle opacity-60 hover:opacity-100"
                        }`}
                      >
                        {option.label}
                        <span className="num opacity-70">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
