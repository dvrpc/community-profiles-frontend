import { EditorView } from "@codemirror/view";

export const EDITOR_THEME = EditorView.theme({
  "&": {
    height: "100%",
    backgroundColor: "#ffffff",
    color: "#1f2937",
  },
  "&.cm-focused": {
    outline: "none",
  },
  ".cm-scroller": {
    overflow: "auto",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: "13px",
    lineHeight: "1.6",
  },
  ".cm-content": {
    padding: "12px 0",
    caretColor: "#111827",
    userSelect: "text",
  },
  ".cm-gutters": {
    backgroundColor: "#f9fafb",
    borderRight: "1px solid #e5e7eb",
    color: "#9ca3af",
  },
  ".cm-activeLine": {
    backgroundColor: "#f9fafb",
  },
  ".cm-activeLineGutter": {
    backgroundColor: "#f3f4f6",
  },
  ".cm-template-token": {
    backgroundColor: "#dbeafe",
    color: "#1e3a8a",
    borderRadius: "3px",
  },
  ".cm-template-block": {
    backgroundColor: "#ede9fe",
    color: "#4c1d95",
    borderRadius: "3px",
  },
  ".cm-template-comment": {
    backgroundColor: "#f3f4f6",
    color: "#6b7280",
    borderRadius: "3px",
  },
});
