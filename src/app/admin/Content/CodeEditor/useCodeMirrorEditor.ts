"use client";

import { useEffect, useRef } from "react";
import { EditorState } from "@codemirror/state";
import type { Extension } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

interface Options {
  value: string;
  onChange: (value: string) => void;
  getExtensions: () => Extension[];
}

export function useCodeMirrorEditor({
  value,
  onChange,
  getExtensions,
}: Options) {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const latestValueRef = useRef(value);
  const applyingExternalRef = useRef(false);

  onChangeRef.current = onChange;
  latestValueRef.current = value;

  useEffect(() => {
    if (!containerRef.current) return;

    const state = EditorState.create({
      doc: latestValueRef.current,
      extensions: [
        ...getExtensions(),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !applyingExternalRef.current) {
            onChangeRef.current(update.state.doc.toString());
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

  // Keep the editor in sync when the value changes externally.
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

  return { containerRef, viewRef };
}
