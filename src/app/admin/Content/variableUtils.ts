import type { Completion } from "@codemirror/autocomplete";
import { VariableSuggestion } from "@/types/types";

export interface RankedCompletion {
  option: Completion;
  score: number;
  order: number;
}

export function rankCompletions(items: RankedCompletion[]): Completion[] {
  return items
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.order - b.order ||
        a.option.label.localeCompare(b.option.label),
    )
    .map(({ option }) => option);
}

/**
 * Returns a score for how well the query matches a variable, or null if it
 * does not match. Searches name, description, concept and ACS variable id.
 */
export function scoreVariableMatch(
  query: string,
  variable: VariableSuggestion,
): number | null {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const normalizedQuery = terms.join("");
  if (!normalizedQuery) return 1;

  const fields: Array<[string, number]> = [
    [variable.name ?? "", 4],
    [variable.acs_variable ?? "", 2.5],
    [variable.concept ?? "", 1.5],
    [variable.description ?? "", 1],
  ];

  let best: number | null = null;

  for (const [field, weight] of fields) {
    const normalizedField = field.toLowerCase();
    if (!normalizedField) continue;

    let score: number | null = null;
    const substringIndex = normalizedField.indexOf(normalizedQuery);
    if (substringIndex !== -1) {
      score = (substringIndex === 0 ? 1 : 0.7) * weight;
    } else if (
      terms.length > 1 &&
      terms.every((term) => normalizedField.includes(term))
    ) {
      score = 0.8 * weight;
    } else if (isSubsequence(normalizedQuery, normalizedField)) {
      score = 0.4 * weight;
    }

    if (score !== null && (best === null || score > best)) {
      best = score;
    }
  }

  return best;
}

export function scoreNameMatch(
  query: string,
  value: string,
): number | null {
  const normalizedQuery = query.toLowerCase();
  const normalizedValue = value.toLowerCase();
  if (!normalizedQuery) return 1;
  if (normalizedValue.startsWith(normalizedQuery)) return 3;
  if (normalizedValue.includes(normalizedQuery)) return 2;
  if (isSubsequence(normalizedQuery, normalizedValue)) return 1;
  return null;
}

function isSubsequence(query: string, value: string): boolean {
  let queryIndex = 0;
  for (let i = 0; i < value.length && queryIndex < query.length; i++) {
    if (value[i] === query[queryIndex]) queryIndex++;
  }
  return queryIndex === query.length;
}

export function getVariableCompletions(
  query: string,
  variables: VariableSuggestion[],
  makeApply: (name: string) => Completion["apply"],
  order = 0,
  bonus = 0.5,
): RankedCompletion[] {
  const scored: RankedCompletion[] = [];

  for (const variable of variables) {
    const score = scoreVariableMatch(query, variable);
    if (score === null) continue;
    scored.push({
      score: score + bonus,
      order,
      option: {
        label: variable.name,
        detail:
          variable.description || variable.concept || variable.data_source,
        info: [
          variable.concept,
          variable.description,
          variable.acs_variable
            ? `ACS: ${variable.acs_variable}`
            : undefined,
        ]
          .filter(Boolean)
          .join(" — "),
        type: "variable",
        apply: makeApply(variable.name),
      },
    });
  }

  return scored;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getUsedNames(
  expressions: string[],
  variables: VariableSuggestion[],
): string[] {
  const used = new Set<string>();
  const names = variables.map((variable) => variable.name);
  const patterns = names.map(
    (name) =>
      new RegExp(
        `(^|[^A-Za-z0-9_.])${escapeRegExp(name)}(?![A-Za-z0-9_])`,
      ),
  );

  expressions.forEach((expression) => {
    names.forEach((name, index) => {
      if (patterns[index].test(expression)) used.add(name);
    });
  });

  return names.filter((name) => used.has(name));
}
