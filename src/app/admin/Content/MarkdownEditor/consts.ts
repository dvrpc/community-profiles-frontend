export const TAG_DELIMITERS = {
  expr: "}}",
  block: "%}",
  comment: "#}",
} as const;

export type TemplateTokenKind = keyof typeof TAG_DELIMITERS;

export const TEMPLATE_TOKEN_CLASSES: Record<TemplateTokenKind, string> = {
  expr: "cm-template-token",
  block: "cm-template-block",
  comment: "cm-template-comment",
};

export interface TemplateFilter {
  name: string;
  detail: string;
}

export interface TemplateMacro {
  name: string;
  signature: string;
  detail: string;
  /** CodeMirror snippet template with ${field} placeholders. */
  snippet: string;
}

export const TEMPLATE_FILTERS: TemplateFilter[] = [
  { name: "format_number", detail: "Format with commas (floats to 1 decimal)" },
  { name: "toFixed", detail: "Fixed decimal places, e.g. toFixed(2)" },
  { name: "round", detail: "Round to the nearest integer or N decimals" },
  { name: "default", detail: "Fallback value when the variable is missing" },
];

export const BUILTIN_MACROS: TemplateMacro[] = [
  {
    name: "display_variable",
    signature:
      "display_variable(num, label, geo=None, moe=None, is_pct=false)",
    detail: "Formatted stat block: value, label, geography, margin of error",
    snippet: "display_variable(${num}, ${label}, ${geo}, ${moe})",
  },
];

export const ATTRIBUTE_OPTIONS = [
  { name: "value", detail: "Variable value" },
  { name: "moe", detail: "Margin of error" },
];

// Roots that exist on the server-side profile object in addition to variables.
export const PROFILE_ROOTS = new Set([
  "geography",
  "metadata",
  "county",
  "region",
  "geoid",
  "state",
  "mun_name",
]);

export const PROFILE_ROOT_DETAILS: Record<string, string> = {
  geography: "Current geography details (name, geoid, etc.)",
  metadata: "Profile metadata",
  county: "County profile (for municipality pages)",
  region: "Region profile (for county pages)",
  geoid: "Current geography GEOID",
  state: "State code",
  mun_name: "Municipality name",
};

export const BLOCK_VALUE_TAGS = [
  "if",
  "elif",
  "set",
  "for",
  "with",
  "do",
  "call",
];

export const JINJA_KEYWORDS = new Set([
  "and",
  "or",
  "not",
  "in",
  "is",
  "if",
  "else",
  "elif",
  "endif",
  "for",
  "endfor",
  "true",
  "false",
  "none",
  "True",
  "False",
  "None",
]);

export const JINJA_GLOBALS = new Set([
  "range",
  "dict",
  "namespace",
  "cycler",
  "joiner",
  "lipsum",
]);

export const JINJA_TESTS = new Set([
  "defined",
  "undefined",
  "none",
  "number",
  "string",
  "mapping",
  "sequence",
  "iterable",
  "boolean",
  "callable",
  "divisibleby",
  "eq",
  "ne",
  "lt",
  "le",
  "gt",
  "ge",
  "in",
  "sameas",
  "escaped",
  "filter",
  "test",
]);

export const JINJA_FILTER_NAMES = new Set([
  ...TEMPLATE_FILTERS.map((filter) => filter.name),
  "abs",
  "attr",
  "batch",
  "capitalize",
  "center",
  "default",
  "d",
  "escape",
  "e",
  "filesizeformat",
  "first",
  "float",
  "forceescape",
  "format",
  "groupby",
  "indent",
  "int",
  "join",
  "last",
  "length",
  "list",
  "lower",
  "map",
  "max",
  "min",
  "pprint",
  "reject",
  "rejectattr",
  "replace",
  "reverse",
  "safe",
  "select",
  "selectattr",
  "slice",
  "sort",
  "string",
  "striptags",
  "sum",
  "title",
  "tojson",
  "trim",
  "truncate",
  "unique",
  "upper",
  "urlencode",
  "urlize",
  "wordcount",
  "wordwrap",
  "xmlattr",
]);
