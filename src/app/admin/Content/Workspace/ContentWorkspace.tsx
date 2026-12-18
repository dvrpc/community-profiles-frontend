"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import Button from "@/components/Buttons/Button";

export type InspectorTab =
  | "preview"
  | "history"
  | "variables"
  | "full";

export interface InspectorContent {
  preview: ReactNode;
  history?: ReactNode;
  variables?: ReactNode;
}

interface Props {
  title: string;
  status?: ReactNode;
  hasEdits: boolean;
  isPending: boolean;
  onSave: () => void;
  outline?: ReactNode;
  composer: ReactNode;
  inspector: InspectorContent;
  fullPreview?: ReactNode;
  tab?: InspectorTab;
  onTabChange?: (tab: InspectorTab) => void;
}

export default function ContentWorkspace({
  title,
  status,
  hasEdits,
  isPending,
  onSave,
  outline,
  composer,
  inspector,
  fullPreview,
  tab,
  onTabChange,
}: Props) {
  const [internalTab, setInternalTab] = useState<InspectorTab>("preview");
  const tabs: { id: InspectorTab; label: string; content: ReactNode }[] = [
    { id: "preview", label: "Preview", content: inspector.preview },
  ];
  if (inspector.history !== undefined) {
    tabs.push({
      id: "history",
      label: "History",
      content: inspector.history,
    });
  }
  if (inspector.variables !== undefined) {
    tabs.push({
      id: "variables",
      label: "Variables",
      content: inspector.variables,
    });
  }
  if (fullPreview !== undefined) {
    tabs.push({
      id: "full",
      label: "Full Preview",
      content: fullPreview,
    });
  }

  const requestedTab = tab ?? internalTab;
  const activeTab = tabs.some((item) => item.id === requestedTab)
    ? requestedTab
    : "preview";
  const activeContent =
    tabs.find((item) => item.id === activeTab)?.content ?? null;
  const isFullPreview = activeTab === "full";

  const selectTab = (nextTab: InspectorTab) => {
    if (onTabChange) {
      onTabChange(nextTab);
    } else {
      setInternalTab(nextTab);
    }
  };

  const layoutClass = outline
    ? "grid-cols-[240px_minmax(0,1fr)_minmax(340px,1fr)]"
    : "grid-cols-[minmax(0,1fr)_minmax(340px,1fr)]";

  return (
    <div className="col-start-2 row-start-2 col-span-3 flex min-h-0 flex-col overflow-hidden rounded-xl border border-dvrpc-gray-6 bg-white shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-dvrpc-gray-6 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-base font-semibold text-dvrpc-gray-1">
            {title}
          </h3>
          {hasEdits && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
              Unsaved
            </span>
          )}
          {status}
        </div>

        <div className="flex items-center gap-4">
          <nav className="flex items-center gap-4">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`border-b-2 pb-1 text-sm font-medium transition ${
                  activeTab === item.id
                    ? "border-dvrpc-blue-3 text-dvrpc-blue-3"
                    : "border-transparent text-dvrpc-gray-3 hover:text-dvrpc-blue-1"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
          <Button
            disabled={!hasEdits || isPending}
            handleClick={onSave}
            type="primary"
          >
            {isPending ? "Saving..." : "Save"}
          </Button>
        </div>
      </header>

      {isFullPreview ? (
        <main className="min-h-0 flex-1 overflow-y-auto bg-dvrpc-gray-7/50 p-6">
          <div className="min-h-full bg-white p-6 shadow-sm">
            {activeContent}
          </div>
        </main>
      ) : (
        <div
          className={`grid min-h-0 flex-1 overflow-hidden ${layoutClass}`}
        >
          {outline && (
            <aside className="min-h-0 overflow-hidden border-r border-dvrpc-gray-6 p-3">
              {outline}
            </aside>
          )}
          <main className="flex min-h-0 flex-col overflow-hidden p-3">
            {composer}
          </main>
          <aside className="flex min-h-0 flex-col overflow-hidden border-l border-dvrpc-gray-6 p-3">
            <div className="min-h-0 flex-1 overflow-y-auto">
              {activeContent}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
