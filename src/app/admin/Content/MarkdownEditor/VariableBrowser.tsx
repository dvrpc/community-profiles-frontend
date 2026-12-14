"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { Variable } from "@/types/types";
import { getUsedVariableNames, scoreVariableMatch } from "./utils";

interface Props {
  variables: Variable[];
  isLoading: boolean;
  content: string;
  onInsert: (name: string) => void;
}

interface VariableListItemProps {
  variable: Variable;
  onInsert: (name: string) => void;
}

function VariableListItem({ variable, onInsert }: VariableListItemProps) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onInsert(variable.name)}
      title={variable.description || variable.name}
      className="w-full rounded-md px-2 py-1.5 text-left transition hover:bg-dvrpc-gray-6 focus:bg-dvrpc-gray-6 focus:outline-none"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-xs font-medium text-dvrpc-blue-1">
          {variable.name}
        </span>
        {variable.acs_variable && (
          <span className="shrink-0 font-mono text-[10px] text-dvrpc-gray-4">
            {variable.acs_variable}
          </span>
        )}
      </div>
      {(variable.description || variable.concept) && (
        <p className="mt-0.5 line-clamp-2 text-[11px] text-dvrpc-gray-3">
          {variable.description || variable.concept}
        </p>
      )}
    </button>
  );
}

interface VariableGroupProps {
  title: string;
  variables: Variable[];
  onInsert: (name: string) => void;
}

function VariableGroup({ title, variables, onInsert }: VariableGroupProps) {
  return (
    <div>
      <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-dvrpc-gray-4">
        {title}
      </p>
      <div className="space-y-0.5">
        {variables.map((variable) => (
          <VariableListItem
            key={variable.id}
            variable={variable}
            onInsert={onInsert}
          />
        ))}
      </div>
    </div>
  );
}

export default function VariableBrowser({
  variables,
  isLoading,
  content,
  onInsert,
}: Props) {
  const [search, setSearch] = useState("");

  const usedVariables = useMemo(() => {
    const byName = new Map(
      variables.map((variable) => [variable.name, variable]),
    );
    return getUsedVariableNames(content, variables)
      .map((name) => byName.get(name))
      .filter((variable): variable is Variable => variable !== undefined);
  }, [content, variables]);

  const groupedVariables = useMemo(() => {
    const groups = new Map<string, Variable[]>();
    for (const variable of variables) {
      const group = variable.concept || variable.data_source || "Other";
      const entries = groups.get(group) ?? [];
      entries.push(variable);
      groups.set(group, entries);
    }
    return Array.from(groups.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([group, entries]) => ({
        group,
        variables: entries.sort((a, b) => a.name.localeCompare(b.name)),
      }));
  }, [variables]);

  const searchResults = useMemo(() => {
    const query = search.trim();
    if (!query) return null;
    return variables
      .map((variable) => ({
        variable,
        score: scoreVariableMatch(query, variable),
      }))
      .filter(
        (
          item,
        ): item is {
          variable: Variable;
          score: number;
        } => item.score !== null,
      )
      .sort(
        (a, b) =>
          b.score - a.score ||
          a.variable.name.localeCompare(b.variable.name),
      )
      .map((item) => item.variable);
  }, [search, variables]);

  let listContent: ReactNode;

  if (isLoading) {
    listContent = (
      <p className="p-2 text-xs text-dvrpc-gray-4">Loading variables...</p>
    );
  } else if (variables.length === 0) {
    listContent = (
      <p className="p-2 text-xs text-dvrpc-gray-4">
        No variables found for this geography level.
      </p>
    );
  } else if (searchResults) {
    listContent =
      searchResults.length === 0 ? (
        <p className="p-2 text-xs text-dvrpc-gray-4">
          No variables match &ldquo;{search}&rdquo;.
        </p>
      ) : (
        <VariableGroup
          title="Search results"
          variables={searchResults}
          onInsert={onInsert}
        />
      );
  } else {
    listContent = (
      <div className="space-y-3">
        {usedVariables.length > 0 && (
          <VariableGroup
            title="Used in this document"
            variables={usedVariables}
            onInsert={onInsert}
          />
        )}
        {groupedVariables.map(({ group, variables: entries }) => (
          <VariableGroup
            key={group}
            title={group}
            variables={entries}
            onInsert={onInsert}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-3 flex h-64 shrink-0 flex-col border-t border-dvrpc-gray-6 pt-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-dvrpc-gray-2">
          Variables
        </h4>
        <span className="text-[11px] text-dvrpc-gray-4">
          {variables.length} available
        </span>
      </div>
      <div className="relative mb-2">
        <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-dvrpc-gray-4" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, description, concept, ACS ID..."
          className="w-full rounded-md border border-dvrpc-gray-5 bg-white py-1.5 pl-7 pr-2 text-xs text-dvrpc-gray-1 placeholder:text-dvrpc-gray-4 focus:border-dvrpc-blue-1 focus:outline-none"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">{listContent}</div>
    </div>
  );
}
