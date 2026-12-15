"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import MultiSelect from "../../Form/MultiSelect";
import { useSource } from "@/lib/hooks";
import {
  SelectOption,
  VariableSuggestion,
} from "@/types/types";
import JsonVariableEditor, {
  JsonVariableEditorHandle,
} from "./JsonVariableEditor";
import { VizDraft } from "./utils";

export interface VizBlockEditorHandle {
  insertVariable: (name: string) => void;
}

interface Props {
  vizId: number | null;
  draft: VizDraft;
  variables: VariableSuggestion[];
  onChange: (draft: VizDraft) => void;
  onDelete?: () => void;
  deleteDisabled?: boolean;
}

const VizBlockEditor = forwardRef<VizBlockEditorHandle, Props>(
  function VizBlockEditor(
    { vizId, draft, variables, onChange, onDelete, deleteDisabled },
    ref,
  ) {
    const { data: sources } = useSource();
    const jsonEditorRef = useRef<JsonVariableEditorHandle>(null);

    const sourceOptions: SelectOption[] =
      sources?.map((source) => ({
        value: source.id,
        label: source.citation,
      })) ?? [];
    const selectedSources = sourceOptions.filter((source) =>
      draft.sourceIds.includes(Number(source.value)),
    );

    useImperativeHandle(ref, () => ({
      insertVariable: (name) =>
        jsonEditorRef.current?.insertVariable(name),
    }));

    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <label className="mb-1 block text-xs font-medium text-dvrpc-gray-2">
              Sources
            </label>
            <MultiSelect
              value={selectedSources}
              options={sourceOptions}
              onChange={(values) =>
                onChange({
                  ...draft,
                  sourceIds: values.map((value) => Number(value.value)),
                  dirty: true,
                })
              }
            />
          </div>
          <button
            type="button"
            onClick={() => jsonEditorRef.current?.format()}
            className="rounded border border-dvrpc-gray-5 bg-white px-3 py-1.5 text-xs text-dvrpc-gray-2 hover:bg-dvrpc-gray-6"
          >
            Format JSON
          </button>
          {vizId !== null && onDelete && (
            <button
              type="button"
              onClick={onDelete}
              disabled={deleteDisabled}
              title={
                deleteDisabled
                  ? "A topic must keep at least one block"
                  : undefined
              }
              className="rounded border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Delete visualization
            </button>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-md border border-dvrpc-gray-5">
          <JsonVariableEditor
            ref={jsonEditorRef}
            value={draft.text}
            variables={variables}
            onChange={(text) =>
              onChange({ ...draft, text, dirty: true })
            }
          />
        </div>
      </div>
    );
  },
);

export default VizBlockEditor;
