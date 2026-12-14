"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { json, jsonParseLinter } from "@codemirror/lang-json";
import { autocompletion } from "@codemirror/autocomplete";
import type {
  Completion,
  CompletionContext,
  CompletionResult,
} from "@codemirror/autocomplete";
import { foldGutter, foldKeymap } from "@codemirror/language";
import { keymap } from "@codemirror/view";
import type { EditorView } from "@codemirror/view";
import { forceLinting, lintGutter, linter } from "@codemirror/lint";
import { createBaseEditorExtensions } from "../CodeEditor/setup";
import { useCodeMirrorEditor } from "../CodeEditor/useCodeMirrorEditor";
import {
  getVariableCompletions,
  rankCompletions,
} from "../variableUtils";
import { VariableSuggestion } from "@/types/types";
import { getUnknownVizVariables, parseVizJson } from "./utils";

export interface JsonVariableEditorHandle {
  focus: () => void;
  insertVariable: (name: string) => void;
  format: () => void;
}

interface Props {
  value: string;
  onChange: (value: string) => void;
  variables: VariableSuggestion[];
}

function isInsideJsonString(text: string, position: number): boolean {
  let inside = false;
  let escaped = false;
  for (let i = 0; i < position; i++) {
    const char = text[i];
    if (escaped) {
      escaped = false;
    } else if (char === "\\") {
      escaped = true;
    } else if (char === '"') {
      inside = !inside;
    }
  }
  return inside;
}

function getStringQuery(before: string): string | null {
  let inside = false;
  let escaped = false;
  let openQuote = -1;

  for (let i = 0; i < before.length; i++) {
    const char = before[i];
    if (escaped) {
      escaped = false;
    } else if (char === "\\") {
      escaped = true;
    } else if (char === '"') {
      inside = !inside;
      if (inside) openQuote = i;
    }
  }

  if (!inside || openQuote === -1) return null;
  const content = before.slice(openQuote + 1);
  if (/[\n\r]/.test(content)) return null;
  const match = /([A-Za-z0-9_.]*)$/.exec(content);
  return match ? match[1] : "";
}

function makeJsonCompletionApply(name: string) {
  return (
    view: EditorView,
    _completion: Completion,
    from: number,
    to: number,
  ) => {
    view.dispatch({
      changes: { from, to, insert: name },
      selection: { anchor: from + name.length },
      userEvent: "input.complete",
    });
  };
}

const JsonVariableEditor = forwardRef<JsonVariableEditorHandle, Props>(
  function JsonVariableEditor({ value, onChange, variables }, ref) {
    const variablesRef = useRef(variables);
    const variableNamesRef = useRef(
      new Set(variables.map((variable) => variable.name)),
    );

    variablesRef.current = variables;
    variableNamesRef.current = new Set(
      variables.map((variable) => variable.name),
    );

    const getExtensions = () => {
      const completionSource = (
        context: CompletionContext,
      ): CompletionResult | null => {
        const { state, pos } = context;
        const before = state.doc.sliceString(0, pos);
        const query = getStringQuery(before);
        if (query === null) return null;

        const after = state.doc.sliceString(
          pos,
          Math.min(state.doc.length, pos + 400),
        );
        // Do not suggest variables while typing a JSON object key.
        if (/^(?:[^"\\\n]|\\.)*"\s*:/.test(after)) return null;
        if (!context.explicit && query.length === 0) return null;

        const scored = getVariableCompletions(
          query,
          variablesRef.current,
          makeJsonCompletionApply,
        );
        if (scored.length === 0) return null;

        return {
          from: pos - query.length,
          filter: false,
          options: rankCompletions(scored),
        };
      };

      const parseLinter = jsonParseLinter();
      const jsonLinter = linter(
        (view) => {
          const syntaxDiagnostics = parseLinter(view);
          if (syntaxDiagnostics.length > 0) return syntaxDiagnostics;

          const text = view.state.doc.toString();
          const unknown = new Set(
            getUnknownVizVariables(text, variableNamesRef.current),
          );
          if (unknown.size === 0) return [];

          const diagnostics = [];
          const stringRegex = /"(?:\\.|[^"\\])*"/g;
          let match: RegExpExecArray | null;
          while ((match = stringRegex.exec(text)) !== null) {
            const end = match.index + match[0].length;
            const after = text.slice(end).trimStart();
            if (after.startsWith(":")) continue;
            try {
              const parsedValue = JSON.parse(match[0]);
              if (
                typeof parsedValue === "string" &&
                unknown.has(parsedValue)
              ) {
                diagnostics.push({
                  from: match.index + 1,
                  to: end - 1,
                  severity: "warning" as const,
                  message: `Unknown variable "${parsedValue}" for this geography level`,
                });
              }
            } catch {
              // The syntax linter already reports malformed strings.
            }
          }
          return diagnostics;
        },
        { delay: 250 },
      );

      return [
        ...createBaseEditorExtensions(),
        json(),
        keymap.of(foldKeymap),
        foldGutter(),
        autocompletion({
          override: [completionSource],
          icons: true,
          activateOnTyping: true,
        }),
        lintGutter(),
        jsonLinter,
      ];
    };

    const { containerRef, viewRef } = useCodeMirrorEditor({
      value,
      onChange,
      getExtensions,
    });

    useEffect(() => {
      if (viewRef.current) forceLinting(viewRef.current);
    }, [variables]);

    useImperativeHandle(ref, () => ({
      focus: () => viewRef.current?.focus(),
      format() {
        const view = viewRef.current;
        if (!view) return;
        const text = view.state.doc.toString();
        const parsed = parseVizJson(text);
        if (!parsed) return;
        const formatted = JSON.stringify(parsed, null, 2);
        if (formatted === text) return;
        view.dispatch({
          changes: { from: 0, to: text.length, insert: formatted },
        });
        view.focus();
      },
      insertVariable(name: string) {
        const view = viewRef.current;
        if (!view) return;
        const selection = view.state.selection.main;
        const text = view.state.doc.toString();
        const insert = isInsideJsonString(text, selection.from)
          ? name
          : JSON.stringify(name);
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
      },
    }));

    return (
      <div
        ref={containerRef}
        className="min-h-0 flex-1 overflow-hidden"
      />
    );
  },
);

export default JsonVariableEditor;
