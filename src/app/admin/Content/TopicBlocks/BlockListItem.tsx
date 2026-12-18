"use client";

import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { EditableTopicBlock } from "./utils";

interface Props {
  block: EditableTopicBlock;
  index: number;
  total: number;
  isSelected: boolean;
  onSelect: () => void;
  onMove: (direction: -1 | 1) => void;
  onToggleWidth: () => void;
  onRemove: () => void;
}

export default function BlockListItem({
  block,
  index,
  total,
  isSelected,
  onSelect,
  onMove,
  onToggleWidth,
  onRemove,
}: Props) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      className={`group cursor-pointer rounded-md border p-2 transition ${
        isSelected
          ? "border-dvrpc-blue-3 bg-dvrpc-blue-6"
          : "border-dvrpc-gray-6 hover:bg-dvrpc-gray-7"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs font-semibold text-dvrpc-blue-1">
          {block.type === "text"
            ? "Text"
            : block.vizId === null
              ? "New visualization"
              : `Visualization ${block.vizId}`}
        </span>
        <span className="shrink-0 text-[10px] uppercase tracking-wide text-dvrpc-gray-4">
          {block.width}
        </span>
      </div>
      {block.type === "text" && (
        <p className="mt-0.5 truncate text-[11px] text-dvrpc-gray-3">
          {block.file.trim() || "Empty text block"}
        </p>
      )}
      <div
        className={`mt-2 items-center gap-1 ${
          isSelected
            ? "flex"
            : "hidden group-hover:flex group-focus-within:flex"
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          disabled={index === 0}
          onClick={() => onMove(-1)}
          title="Move up"
          className="rounded p-1 text-dvrpc-gray-3 hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ArrowUp size={14} />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
          title="Move down"
          className="rounded p-1 text-dvrpc-gray-3 hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ArrowDown size={14} />
        </button>
        <button
          type="button"
          onClick={onToggleWidth}
          title="Toggle width"
          className="rounded border border-dvrpc-gray-5 bg-white px-1.5 py-0.5 text-[11px] text-dvrpc-gray-2 hover:bg-dvrpc-gray-6"
        >
          {block.width === "full" ? "Half" : "Full"}
        </button>
        <button
          type="button"
          onClick={onRemove}
          disabled={total <= 1}
          title={
            total <= 1
              ? "A topic must keep at least one block"
              : "Remove block"
          }
          className="ml-auto rounded p-1 text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}
