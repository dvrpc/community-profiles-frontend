"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { EditorState, RangeSetBuilder } from "@codemirror/state";
import {
  Decoration,
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate,
  crosshairCursor,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
  rectangularSelection,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  bracketMatching,
  defaultHighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import {
  CompletionContext,
  CompletionResult,
  autocompletion,
  completionKeymap,
  nextSnippetField,
  prevSnippetField,
  snippetKeymap,
  startCompletion,
} from "@codemirror/autocomplete";
import { forceLinting, lintGutter, linter } from "@codemirror/lint";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { Variable } from "@/types/types";
import {
  EDITOR_THEME,
  TAG_DELIMITERS,
  TEMPLATE_TOKEN_CLASSES,
} from "./consts";
import {
  getAttributeOptions,
  getCurrentWord,
  getFilterOptions,
  getTagContext,
  getTemplateDefinitions,
  getTemplateOptions,
  isBlockValueContext,
  isInsideString,
  scanTemplateTokens,
  validateTemplate,
} from "./utils";

interface Props {
  value: string;
  handleChange: (value: string) => void;
  variables: Variable[];
  variableNames: Set<string>;
}

export interface MarkdownEditorHandle {
  focus: () => void;
  insertVariable: (name: string) => void;
  openVariableTag: () => void;
  applyFilter: (filter: string) => void;
}

function buildTemplateDecorations(view: EditorView): DecorationSet {
  const text = view.state.doc.toString();
  const builder = new RangeSetBuilder<Decoration>();

  for (const token of scanTemplateTokens(text)) {
    if (!token.closed) continue;
    builder.add(
      token.from,
      token.to,
      Decoration.mark({ class: TEMPLATE_TOKEN_CLASSES[token.kind] }),
    );
  }

  return builder.finish();
}

const templateHighlight = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildTemplateDecorations(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged) {
        this.decorations = buildTemplateDecorations(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

function insertVariableInView(view: EditorView, name: string) {
  const selection = view.state.selection.main;
  const insert = `{{ ${name} }}`;
  view.dispatch({
    changes: {
      from: selection.from,
      to: selection.to,
      insert,
    },
    selection: { anchor: selection.from + insert.length },
    userEvent: "input.paste",
  });
  view.focus();
}

function insertVariableTagInView(view: EditorView) {
  const selection = view.state.selection.main;
  const insert = "{{  }}";
  view.dispatch({
    changes: {
      from: selection.from,
      to: selection.to,
      insert,
    },
    selection: { anchor: selection.from + 3 },
  });
  view.focus();
  startCompletion(view);
}

function applyFilterInView(view: EditorView, filter: string) {
  const selection = view.state.selection.main;
  const selected = view.state.sliceDoc(selection.from, selection.to).trim();
  const insert = selected
    ? `{{ ${selected} | ${filter} }}`
    : `{{  | ${filter} }}`;
  const cursor = selected
    ? selection.from + insert.length
    : selection.from + 3;
  view.dispatch({
    changes: {
      from: selection.from,
      to: selection.to,
      insert,
    },
    selection: { anchor: cursor },
  });
  view.focus();
  if (!selected) startCompletion(view);
}

const MarkdownEditor = forwardRef<MarkdownEditorHandle, Props>(
  function MarkdownEditor(
    { value, handleChange, variables, variableNames },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement>(null);
    const viewRef = useRef<EditorView | null>(null);
    const handleChangeRef = useRef(handleChange);
    const variablesRef = useRef(variables);
    const variableNamesRef = useRef(variableNames);
    const applyingExternalRef = useRef(false);
    const latestValueRef = useRef(value);

    handleChangeRef.current = handleChange;
    variablesRef.current = variables;
    variableNamesRef.current = variableNames;
    latestValueRef.current = value;

    useEffect(() => {
      if (!containerRef.current) return;

      const templateCompletionSource = (
        context: CompletionContext,
      ): CompletionResult | null => {
        const { state, pos } = context;
        const before = state.doc.sliceString(0, pos);
        const tag = getTagContext(before);

        if (!tag || tag.kind === "comment") return null;

        const { kind, tokenText } = tag;
        if (/[\n\r]/.test(tokenText) || isInsideString(tokenText)) {
          return null;
        }

        const closingDelimiter = TAG_DELIMITERS[kind];

        if (kind === "expr") {
          const lastPipe = tokenText.lastIndexOf("|");
          if (lastPipe !== -1) {
            const afterPipe = tokenText.slice(lastPipe + 1);
            const filterMatch = /^(\s*)([A-Za-z_][A-Za-z0-9_]*)?$/.exec(
              afterPipe,
            );
            if (filterMatch) {
              const query = filterMatch[2] ?? "";
              const options = getFilterOptions(query, closingDelimiter);
              if (options.length > 0) {
                return {
                  from: pos - query.length,
                  filter: false,
                  options,
                };
              }
            }
          }

          const dotMatch =
            /([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)?$/.exec(
              tokenText,
            );
          if (dotMatch) {
            const root = dotMatch[1];
            const query = dotMatch[2] ?? "";
            const isVariable = variablesRef.current.some(
              (variable) => variable.name === root,
            );
            const options = getAttributeOptions(
              query,
              closingDelimiter,
              isVariable,
            );
            if (options.length > 0) {
              return {
                from: pos - query.length,
                filter: false,
                options,
              };
            }
            return null;
          }
        }

        if (kind === "block" && !isBlockValueContext(tokenText)) {
          return null;
        }

        const query = getCurrentWord(tokenText);
        const options = getTemplateOptions({
          query,
          closingDelimiter,
          variables: variablesRef.current,
          variableNames: variableNamesRef.current,
          definitions: getTemplateDefinitions(state.doc.toString()),
        });

        if (options.length === 0) return null;

        return {
          from: pos - query.length,
          filter: false,
          options,
        };
      };

      const templateLinter = linter(
        (view) =>
          validateTemplate(
            view.state.doc.toString(),
            variableNamesRef.current,
          ).map((issue) => {
            const length = view.state.doc.length;
            const from = Math.min(issue.from, length);
            const to = Math.min(Math.max(issue.to, from + 1), length);
            return {
              from,
              to,
              severity: issue.severity,
              message: issue.message,
            };
          }),
        { delay: 250 },
      );

      const state = EditorState.create({
        doc: latestValueRef.current,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          history(),
          drawSelection(),
          dropCursor(),
          EditorState.allowMultipleSelections.of(true),
          indentOnInput(),
          syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
          bracketMatching(),
          rectangularSelection(),
          crosshairCursor(),
          highlightActiveLine(),
          highlightSelectionMatches(),
          markdown({ base: markdownLanguage }),
          autocompletion({
            override: [templateCompletionSource],
            icons: true,
            activateOnTyping: true,
          }),
          snippetKeymap.of([
            { key: "Tab", run: nextSnippetField, shift: prevSnippetField },
          ]),
          templateHighlight,
          lintGutter(),
          templateLinter,
          keymap.of([
            ...defaultKeymap,
            ...searchKeymap,
            ...historyKeymap,
            ...completionKeymap,
            indentWithTab,
          ]),
          EditorView.lineWrapping,
          EDITOR_THEME,
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !applyingExternalRef.current) {
              handleChangeRef.current(update.state.doc.toString());
            }
          }),
        ],
      });

      const view = new EditorView({
        state,
        parent: containerRef.current,
      });
      viewRef.current = view;

      return () => {
        view.destroy();
        viewRef.current = null;
      };
    }, []);

    // Keep the editor in sync when the value is changed externally
    // (switching content, restoring a history version, etc.).
    useEffect(() => {
      const view = viewRef.current;
      if (!view) return;
      const current = view.state.doc.toString();
      if (current === value) return;

      applyingExternalRef.current = true;
      view.dispatch({
        changes: { from: 0, to: current.length, insert: value },
      });
      applyingExternalRef.current = false;
    }, [value]);

    // Re-run diagnostics when the available variables finish loading or the
    // geography level changes.
    useEffect(() => {
      if (viewRef.current) forceLinting(viewRef.current);
    }, [variableNames]);

    const runAction = (action: (view: EditorView) => void) => {
      const view = viewRef.current;
      if (view) action(view);
    };

    const openVariableTag = () =>
      runAction(insertVariableTagInView);

    const applyFilter = (filter: string) =>
      runAction((view) => applyFilterInView(view, filter));

    useImperativeHandle(ref, () => ({
      focus: () => viewRef.current?.focus(),
      insertVariable: (name) =>
        runAction((view) => insertVariableInView(view, name)),
      openVariableTag,
      applyFilter,
    }));

    const runWithoutBlur = (
      event: React.MouseEvent,
      action: () => void,
    ) => {
      event.preventDefault();
      action();
    };

    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-dvrpc-gray-3">Snippets:</span>
          <button
            type="button"
            onMouseDown={(event) =>
              runWithoutBlur(event, openVariableTag)
            }
            className="rounded border border-dvrpc-gray-5 bg-white px-2 py-1 text-dvrpc-gray-1 hover:bg-dvrpc-gray-6"
          >
            + Variable
          </button>
          <button
            type="button"
            onMouseDown={(event) =>
              runWithoutBlur(event, () => applyFilter("format_number"))
            }
            className="rounded border border-dvrpc-gray-5 bg-white px-2 py-1 text-dvrpc-gray-1 hover:bg-dvrpc-gray-6"
          >
            Format number
          </button>
          <span className="ml-auto text-dvrpc-gray-4">
            Type {"{{"} to search variables
          </span>
        </div>
        <div
          ref={containerRef}
          className="min-h-0 flex-1 overflow-hidden rounded-md border border-dvrpc-gray-5"
        />
      </div>
    );
  },
);

export default MarkdownEditor;
