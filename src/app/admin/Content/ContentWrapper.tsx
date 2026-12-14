"use client";

import { useEffect, useMemo, useRef } from "react";
import MarkdownEditor, {
  MarkdownEditorHandle,
} from "./MarkdownEditor/MarkdownEditor";
import MarkdownPreview from "./MarkdownPreview";
import VariableBrowser from "./MarkdownEditor/VariableBrowser";
import VersionControl from "./VersionControl";
import ContentWorkspace from "./Workspace/ContentWorkspace";
import { Content, GeoLevel } from "@/types/types";
import PreviewError from "./PreviewError";
import { validateTemplate } from "./MarkdownEditor/utils";
import { useDebouncedValue } from "./previewUtils";
import { useContentPreview, useVariableSuggestions } from "@/lib/hooks";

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
  const debouncedValue = useDebouncedValue(value, 450);

  const { variables, isLoading: variablesLoading } =
    useVariableSuggestions(geoLevel);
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

  const previewMessage = previewError ? (
    <PreviewError error={previewError} />
  ) : (
    <MarkdownPreview content={preview ? preview : ""} />
  );

  return (
    <ContentWorkspace
      title="Category Content"
      status={
        issues.length > 0 ? (
          <span
            className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
            title={issues.map((issue) => issue.message).join("\n")}
          >
            {issues.length} {issues.length === 1 ? "issue" : "issues"}
          </span>
        ) : undefined
      }
      hasEdits={hasEdits}
      isPending={isPending}
      onSave={handleSave}
      composer={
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
      }
      inspector={{
        preview: (
          <div>
            {previewLoading && (
              <p className="mb-2 text-xs text-dvrpc-gray-4">Rendering...</p>
            )}
            {previewMessage}
          </div>
        ),
        history: (
          <VersionControl
            content={content}
            handleClick={handleVersionChange}
          />
        ),
        variables: (
          <VariableBrowser
            variables={variables}
            isLoading={variablesLoading}
            content={value}
            onInsert={(name) => editorRef.current?.insertVariable(name)}
          />
        ),
      }}
      fullPreview={
        <div>
          {previewLoading && (
            <p className="mb-2 text-xs text-dvrpc-gray-4">Rendering...</p>
          )}
          {previewMessage}
        </div>
      }
    />
  );
}
