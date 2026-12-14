"use client";

import Button from "@/components/Buttons/Button";
import { useContentPreview, useGeoVariable } from "@/lib/hooks";
import { useEffect, useMemo, useRef, useState } from "react";
import MarkdownEditor, {
  MarkdownEditorHandle,
} from "./MarkdownEditor/MarkdownEditor";
import MarkdownPreview from "./MarkdownPreview";
import VariableBrowser from "./MarkdownEditor/VariableBrowser";
import VersionControl from "./VersionControl";
import { Content, GeoLevel } from "@/types/types";
import { validateTemplate } from "./MarkdownEditor/utils";

interface Props {
  value: string;
  content: Content;
  hasEdits: boolean;
  geoLevel: GeoLevel;
  isPending: boolean;
  geoid: string | undefined;
  setValue: (value: string) => void;
  handleSave: () => void;
  setHasEdits: (hasEdits: boolean) => void;
  handleVersionChange: (file: string, index: number) => void;
}

function getPreviewErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return "Unable to render preview.";
  const raw = error.message;
  const match = raw.match(/^API error \d+:\s*([\s\S]*)$/);
  const detailText = match ? match[1] : raw;
  try {
    const parsed = JSON.parse(detailText);
    if (parsed && typeof parsed === "object" && "detail" in parsed) {
      return String(parsed.detail);
    }
  } catch {
    // Not JSON; fall through to the raw message.
  }
  return detailText;
}

export default function ContentWrapper({
  value,
  content,
  hasEdits,
  geoLevel,
  isPending,
  geoid,
  setValue,
  handleSave,
  setHasEdits,
  handleVersionChange,
}: Props) {
  const editorRef = useRef<MarkdownEditorHandle>(null);
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedValue(value), 450);
    return () => clearTimeout(timeout);
  }, [value]);

  const { data: variableData, isLoading: variablesLoading } =
    useGeoVariable(geoLevel);
  const variables = useMemo(() => variableData ?? [], [variableData]);
  const variableNames = useMemo(
    () => new Set(variables.map((variable) => variable.name)),
    [variables],
  );

  const issues = useMemo(
    () => validateTemplate(value, variableNames),
    [value, variableNames],
  );

  const {
    data: preview,
    error: previewError,
    isFetching: previewLoading,
  } = useContentPreview(debouncedValue, geoLevel, geoid);

  useEffect(() => {
    if (content) {
      setValue(content.file);
      setHasEdits(false);
    }
  }, [content]);

  if (!content) return <p>Loading content...</p>;

  return (
    <>
      <div className="col-start-2 row-start-2 flex min-h-0 flex-col overflow-hidden rounded-xl border border-dvrpc-gray-6 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <h3 className="text-lg font-semibold text-dvrpc-gray-1">Editor</h3>
          {issues.length > 0 && (
            <span
              className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
              title={issues.map((issue) => issue.message).join("\n")}
            >
              {issues.length} {issues.length === 1 ? "issue" : "issues"}
            </span>
          )}
        </div>
        <MarkdownEditor
          ref={editorRef}
          value={value}
          variables={variables}
          variableNames={variableNames}
          handleChange={(nextValue) => {
            setValue(nextValue);
            setHasEdits(true);
          }}
        />
        <VariableBrowser
          variables={variables}
          isLoading={variablesLoading}
          content={value}
          onInsert={(name) => editorRef.current?.insertVariable(name)}
        />
      </div>
      <div className="col-start-3 row-start-2 min-h-0 overflow-auto rounded-xl border border-dvrpc-gray-6 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h3 className="text-lg font-semibold text-dvrpc-gray-1">Preview</h3>
            {previewLoading && (
              <span className="text-xs text-dvrpc-gray-4">Rendering...</span>
            )}
          </div>
          <Button
            disabled={!hasEdits || isPending}
            handleClick={handleSave}
            type="primary"
          >
            {isPending ? "Saving..." : "Save Content"}
          </Button>
        </div>
        {previewError ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <p className="font-medium">Preview error</p>
            <p className="mt-1 whitespace-pre-wrap break-words">
              {getPreviewErrorMessage(previewError)}
            </p>
          </div>
        ) : (
          <MarkdownPreview content={preview ? preview : ""} />
        )}
      </div>
      <div className="col-start-4 row-start-2 min-h-0 overflow-auto rounded-xl border border-dvrpc-gray-6 bg-white shadow-sm">
        <VersionControl
          content={content}
          handleClick={handleVersionChange}
        />
      </div>
    </>
  );
}
