import { snippet } from "@codemirror/autocomplete";
import type { Completion } from "@codemirror/autocomplete";
import type { EditorView } from "@codemirror/view";
import { Variable } from "@/types/types";
import {
  ATTRIBUTE_OPTIONS,
  BLOCK_VALUE_TAGS,
  BUILTIN_MACROS,
  JINJA_GLOBALS,
  JINJA_KEYWORDS,
  JINJA_TESTS,
  PROFILE_ROOTS,
  PROFILE_ROOT_DETAILS,
  TAG_DELIMITERS,
  TEMPLATE_FILTERS,
  TemplateTokenKind,
} from "./consts";

export interface TemplateToken {
  from: number;
  to: number;
  expr: string;
  closed: boolean;
  kind: TemplateTokenKind;
}

export interface TemplateIssue {
  from: number;
  to: number;
  message: string;
  severity: "warning" | "error";
}

export interface TemplateDefinitions {
  /** Names introduced by {% set %}, {% for %}, macro params, imports, etc. */
  variables: Set<string>;
  /** Macro names imported or defined in the document. */
  macros: Set<string>;
}

// ---------------------------------------------------------------------------
// Tokenizing
// ---------------------------------------------------------------------------

export function scanTemplateTokens(text: string): TemplateToken[] {
  const tokens: TemplateToken[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const candidates = [
      { kind: "expr" as const, index: text.indexOf("{{", cursor) },
      { kind: "block" as const, index: text.indexOf("{%", cursor) },
      { kind: "comment" as const, index: text.indexOf("{#", cursor) },
    ].filter((candidate) => candidate.index !== -1);

    if (candidates.length === 0) break;

    candidates.sort((a, b) => a.index - b.index);
    const { kind, index: start } = candidates[0];
    const end = text.indexOf(TAG_DELIMITERS[kind], start + 2);

    if (end === -1) {
      tokens.push({
        from: start,
        to: text.length,
        expr: text.slice(start + 2),
        closed: false,
        kind,
      });
      break;
    }

    tokens.push({
      from: start,
      to: end + 2,
      expr: text.slice(start + 2, end),
      closed: true,
      kind,
    });
    cursor = end + 2;
  }

  return tokens;
}

export function getTagContext(before: string): {
  kind: TemplateTokenKind;
  open: number;
  tokenText: string;
} | null {
  const candidates = [
    { kind: "expr" as const, index: before.lastIndexOf("{{") },
    { kind: "block" as const, index: before.lastIndexOf("{%") },
    { kind: "comment" as const, index: before.lastIndexOf("{#") },
  ].filter((candidate) => candidate.index !== -1);

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => b.index - a.index);
  const latest = candidates[0];
  const closeIndex = before.lastIndexOf(TAG_DELIMITERS[latest.kind]);

  if (closeIndex > latest.index) return null;

  return {
    kind: latest.kind,
    open: latest.index,
    tokenText: before.slice(latest.index + 2),
  };
}

export function isInsideString(text: string): boolean {
  const singleQuotes = text.match(/(?<!\\)'/g)?.length ?? 0;
  const doubleQuotes = text.match(/(?<!\\)"/g)?.length ?? 0;
  return singleQuotes % 2 === 1 || doubleQuotes % 2 === 1;
}

export function getCurrentWord(tokenText: string): string {
  const match = /([A-Za-z_][A-Za-z0-9_]*)$/.exec(tokenText);
  return match ? match[1] : "";
}

// ---------------------------------------------------------------------------
// Template definitions
// ---------------------------------------------------------------------------

/** Parses {% set %}, {% for %}, {% macro %}, and {% import %} statements. */
export function getTemplateDefinitions(text: string): TemplateDefinitions {
  const variables = new Set<string>();
  const macros = new Set<string>();

  const addCommaList = (target: Set<string>, list: string) => {
    for (const part of list.split(",")) {
      const cleaned = part.trim();
      if (!cleaned) continue;
      const asMatch =
        /^([A-Za-z_][A-Za-z0-9_]*)\s+as\s+([A-Za-z_][A-Za-z0-9_]*)$/.exec(
          cleaned,
        );
      const name = asMatch
        ? asMatch[2]
        : /^([A-Za-z_][A-Za-z0-9_]*)/.exec(cleaned)?.[1];
      if (name) target.add(name);
    }
  };

  for (const token of scanTemplateTokens(text)) {
    if (!token.closed || token.kind !== "block") continue;
    const content = token.expr.trim();

    const setMatch = /^set\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(content);
    if (setMatch) {
      variables.add(setMatch[1]);
      continue;
    }

    const forMatch = /^for\s+(.+?)\s+in\b/.exec(content);
    if (forMatch) {
      addCommaList(variables, forMatch[1]);
      continue;
    }

    const macroMatch =
      /^macro\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([\s\S]*?)\)/.exec(content);
    if (macroMatch) {
      macros.add(macroMatch[1]);
      for (const param of macroMatch[2].split(",")) {
        const paramName = /^\s*([A-Za-z_][A-Za-z0-9_]*)/.exec(param)?.[1];
        if (paramName) variables.add(paramName);
      }
      continue;
    }

    const fromMatch =
      /^from\s+['"][^'"]+['"]\s+import\s+([\s\S]+)$/.exec(content);
    if (fromMatch) {
      addCommaList(macros, fromMatch[1]);
      continue;
    }

    const importMatch =
      /^import\s+['"][^'"]+['"]\s+as\s+([A-Za-z_][A-Za-z0-9_]*)/.exec(
        content,
      );
    if (importMatch) {
      variables.add(importMatch[1]);
      continue;
    }

    const withMatch = /^with\s+([\s\S]+)$/.exec(content);
    if (withMatch) {
      for (const part of withMatch[1].split(",")) {
        const name = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(part)?.[1];
        if (name) variables.add(name);
      }
    }
  }

  return { variables, macros };
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

function stripStringLiterals(expr: string): string {
  return expr.replace(/'[^']*'|"[^"]*"/g, " ");
}

/**
 * Returns identifiers in an expression that refer to variables, macros,
 * profile roots, or template-local names. Attribute names, keyword argument
 * names, filter names, tests, and keywords are excluded.
 */
export function extractExpressionIdentifiers(expr: string): string[] {
  const cleaned = stripStringLiterals(expr);
  const identifiers: string[] = [];
  const regex = /(?<![.\w])([A-Za-z_][A-Za-z0-9_]*)/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(cleaned)) !== null) {
    const identifier = match[1];
    if (JINJA_KEYWORDS.has(identifier)) continue;
    if (JINJA_GLOBALS.has(identifier)) continue;

    const before = cleaned.slice(0, match.index).trimEnd();
    const after = cleaned
      .slice(match.index + identifier.length)
      .trimStart();

    // Keyword argument name: display_variable(num=...)
    if (after.startsWith("=") && !after.startsWith("==")) continue;

    // Filter name after a pipe: value | format_number
    if (before.endsWith("|")) continue;

    // Jinja test name: value is defined / value is not defined
    if (/\bis(?:\s+not)?$/.test(before) && JINJA_TESTS.has(identifier)) {
      continue;
    }

    identifiers.push(identifier);
  }

  return identifiers;
}

export function extractAllIdentifiers(expr: string): string[] {
  const withoutStrings = stripStringLiterals(expr);
  return Array.from(
    withoutStrings.matchAll(/(?<![.\w])([A-Za-z_][A-Za-z0-9_]*)/g),
    (match) => match[1],
  ).filter((identifier) => !JINJA_KEYWORDS.has(identifier));
}

export function getUsedVariableNames(
  text: string,
  variables: Variable[],
): string[] {
  const variableNames = new Set(variables.map((variable) => variable.name));
  const used = new Set<string>();

  for (const token of scanTemplateTokens(text)) {
    if (!token.closed || token.kind === "comment") continue;
    for (const identifier of extractAllIdentifiers(token.expr)) {
      if (variableNames.has(identifier)) used.add(identifier);
    }
  }

  return variables
    .map((variable) => variable.name)
    .filter((name) => used.has(name));
}

interface ValidationContext {
  variableNames: Set<string>;
  definitions: TemplateDefinitions;
}

function validateExpression(
  expr: string,
  from: number,
  to: number,
  context: ValidationContext,
  issues: TemplateIssue[],
  emptyMessage?: string,
) {
  const trimmed = expr.trim();
  if (!trimmed) {
    if (emptyMessage) {
      issues.push({
        from,
        to,
        message: emptyMessage,
        severity: "warning",
      });
    }
    return;
  }

  for (const identifier of extractExpressionIdentifiers(trimmed)) {
    if (
      context.variableNames.has(identifier) ||
      context.definitions.variables.has(identifier) ||
      context.definitions.macros.has(identifier) ||
      BUILTIN_MACROS.some((macro) => macro.name === identifier) ||
      PROFILE_ROOTS.has(identifier)
    ) {
      continue;
    }

    issues.push({
      from,
      to,
      message: `Unknown variable "${identifier}"${
        context.variableNames.size === 0
          ? ""
          : " for this geography level"
      }`,
      severity: "warning",
    });
  }
}

function validateBlock(
  content: string,
  from: number,
  to: number,
  context: ValidationContext,
  issues: TemplateIssue[],
) {
  const trimmed = content.trim();
  if (!trimmed) return;

  const tagMatch = /^([A-Za-z_][A-Za-z0-9_]*)/.exec(trimmed);
  if (!tagMatch) return;
  const tag = tagMatch[1];
  const rest = trimmed.slice(tag.length).trim();

  switch (tag) {
    case "if":
    case "elif":
    case "do":
      validateExpression(rest, from, to, context, issues);
      break;
    case "set": {
      const assignment = /^[A-Za-z_][A-Za-z0-9_]*\s*=\s*([\s\S]+)$/.exec(
        rest,
      );
      if (assignment) {
        validateExpression(assignment[1], from, to, context, issues);
      }
      break;
    }
    case "for": {
      const match = /^[\s\S]+?\s+in\s+([\s\S]+)$/.exec(rest);
      if (match) {
        validateExpression(match[1], from, to, context, issues);
      }
      break;
    }
    case "with": {
      for (const part of rest.split(",")) {
        const assignment =
          /^[A-Za-z_][A-Za-z0-9_]*\s*=\s*([\s\S]+)$/.exec(part.trim());
        if (assignment) {
          validateExpression(assignment[1], from, to, context, issues);
        }
      }
      break;
    }
    case "call": {
      const expression = rest
        .replace(/^\([^)]*\)\s*/, "")
        .split("=")[0];
      validateExpression(expression, from, to, context, issues);
      break;
    }
    default:
      // End tags, else, macro/import/from/include/block/filter declarations
      break;
  }
}

export function validateTemplate(
  text: string,
  variableNames: Set<string>,
): TemplateIssue[] {
  const issues: TemplateIssue[] = [];
  const definitions = getTemplateDefinitions(text);
  const context: ValidationContext = { variableNames, definitions };

  for (const token of scanTemplateTokens(text)) {
    if (!token.closed) {
      issues.push({
        from: token.from,
        to: Math.min(token.from + 2, text.length),
        message: `Unclosed Jinja tag: missing "${TAG_DELIMITERS[token.kind]}"`,
        severity: "error",
      });
      continue;
    }

    if (token.kind === "comment") continue;

    if (token.kind === "expr") {
      validateExpression(
        token.expr,
        token.from,
        token.to,
        context,
        issues,
        "Empty variable tag",
      );
    } else {
      validateBlock(token.expr, token.from, token.to, context, issues);
    }
  }

  return issues;
}

// ---------------------------------------------------------------------------
// Matching and ranking
// ---------------------------------------------------------------------------

/**
 * Returns a score for how well the query matches a variable, or null if it
 * does not match. Searches name, description, concept and ACS variable id.
 */
export function scoreVariableMatch(
  query: string,
  variable: Variable,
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

// ---------------------------------------------------------------------------
// Completion helpers
// ---------------------------------------------------------------------------

function hasClosingAfter(
  view: EditorView,
  to: number,
  closingDelimiter: string,
): boolean {
  const after = view.state.doc.sliceString(
    to,
    Math.min(view.state.doc.length, to + 200),
  );
  return after.split(/[\n\r]/)[0].includes(closingDelimiter);
}

export function makeCompletionApply(
  label: string,
  closingDelimiter: string,
) {
  return (
    view: EditorView,
    _completion: Completion,
    from: number,
    to: number,
  ) => {
    const hasClosing = hasClosingAfter(view, to, closingDelimiter);
    const insert = hasClosing ? label : `${label} ${closingDelimiter}`;

    view.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + label.length },
      userEvent: "input.complete",
    });
  };
}

export function makeSnippetApply(
  template: string,
  closingDelimiter: string,
) {
  return (
    view: EditorView,
    completion: Completion,
    from: number,
    to: number,
  ) => {
    const hasClosing = hasClosingAfter(view, to, closingDelimiter);
    const fullTemplate = hasClosing
      ? template
      : `${template} ${closingDelimiter}`;
    snippet(fullTemplate)?.(view, completion, from, to);
  };
}

export function getFilterOptions(
  query: string,
  closingDelimiter: string,
): Completion[] {
  return TEMPLATE_FILTERS.map((filter) => ({
    filter,
    score: scoreNameMatch(query, filter.name),
  }))
    .filter(
      (
        item,
      ): item is {
        filter: (typeof TEMPLATE_FILTERS)[number];
        score: number;
      } => item.score !== null,
    )
    .sort(
      (a, b) =>
        b.score - a.score || a.filter.name.localeCompare(b.filter.name),
    )
    .map(({ filter }) => ({
      label: filter.name,
      detail: filter.detail,
      type: "function",
      apply: makeCompletionApply(filter.name, closingDelimiter),
    }));
}

export function getAttributeOptions(
  query: string,
  closingDelimiter: string,
  isVariable: boolean,
): Completion[] {
  if (!isVariable) return [];

  return ATTRIBUTE_OPTIONS.map((attribute) => ({
    attribute,
    score: scoreNameMatch(query, attribute.name),
  }))
    .filter(
      (
        item,
      ): item is {
        attribute: (typeof ATTRIBUTE_OPTIONS)[number];
        score: number;
      } => item.score !== null,
    )
    .sort((a, b) => b.score - a.score)
    .map(({ attribute }) => ({
      label: attribute.name,
      detail: attribute.detail,
      type: "property",
      apply: makeCompletionApply(attribute.name, closingDelimiter),
    }));
}

/** Inside {% ... %}, only offer completions where a value is expected. */
export function isBlockValueContext(tokenText: string): boolean {
  const query = getCurrentWord(tokenText);
  const beforeWord = tokenText.slice(0, tokenText.length - query.length);
  const trimmedBefore = beforeWord.trimStart();
  if (!trimmedBefore) return false;

  const tagName =
    /^([A-Za-z_][A-Za-z0-9_]*)/.exec(trimmedBefore)?.[1] ?? "";
  if (!BLOCK_VALUE_TAGS.includes(tagName)) return false;
  if (tagName === "set" && !trimmedBefore.includes("=")) return false;
  if (tagName === "for" && !/\sin\s/.test(trimmedBefore)) return false;
  return true;
}

interface TemplateOptionSource {
  query: string;
  closingDelimiter: string;
  variables: Variable[];
  variableNames: Set<string>;
  definitions: TemplateDefinitions;
}

interface RankedCompletion {
  option: Completion;
  score: number;
  order: number;
}

function rankCompletions(items: RankedCompletion[]): Completion[] {
  return items
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.order - b.order ||
        a.option.label.localeCompare(b.option.label),
    )
    .map(({ option }) => option);
}

export function getTemplateOptions({
  query,
  closingDelimiter,
  variables,
  variableNames,
  definitions,
}: TemplateOptionSource): Completion[] {
  const scored: RankedCompletion[] = [];

  for (const variable of variables) {
    const score = scoreVariableMatch(query, variable);
    if (score === null) continue;
    scored.push({
      score: score + 0.5,
      order: 0,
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
        apply: makeCompletionApply(variable.name, closingDelimiter),
      },
    });
  }

  for (const localName of definitions.variables) {
    if (variableNames.has(localName)) continue;
    const score = scoreNameMatch(query, localName);
    if (score === null) continue;
    scored.push({
      score: score * 1.5,
      order: 0,
      option: {
        label: localName,
        detail: "Set in this template",
        type: "variable",
        apply: makeCompletionApply(localName, closingDelimiter),
      },
    });
  }

  const macros = new Map(BUILTIN_MACROS.map((macro) => [macro.name, macro]));
  for (const macroName of definitions.macros) {
    if (macros.has(macroName)) continue;
    macros.set(macroName, {
      name: macroName,
      signature: `${macroName}(...)`,
      detail: "Macro imported or defined in this template",
      snippet: `${macroName}()`,
    });
  }
  for (const macro of macros.values()) {
    const score = scoreNameMatch(query, macro.name);
    if (score === null) continue;
    scored.push({
      score: score * 1.2,
      order: 1,
      option: {
        label: macro.name,
        detail: macro.detail,
        info: macro.signature,
        type: "function",
        apply: makeSnippetApply(macro.snippet, closingDelimiter),
      },
    });
  }

  for (const root of PROFILE_ROOTS) {
    const score = scoreNameMatch(query, root);
    if (score === null) continue;
    scored.push({
      score: score * 0.8,
      order: 2,
      option: {
        label: root,
        detail: PROFILE_ROOT_DETAILS[root] ?? "Profile value",
        type: "property",
        apply: makeCompletionApply(root, closingDelimiter),
      },
    });
  }

  return rankCompletions(scored);
}
