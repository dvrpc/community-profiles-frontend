"use client";

import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { Viz } from "@/types/types";
import BlockListItem from "./BlockListItem";
import { EditableTopicBlock } from "./utils";

interface Props {
  blocks: EditableTopicBlock[];
  isLoading: boolean;
  selectedKey: string | null;
  unplacedVisualizations: Viz[];
  onSelect: (key: string) => void;
  onMove: (key: string, direction: -1 | 1) => void;
  onToggleWidth: (key: string) => void;
  onRemove: (key: string) => void;
  onAddText: () => void;
  onAddViz: (vizId: number) => void;
  onNewViz: () => void;
}

export default function BlockOutline({
  blocks,
  isLoading,
  selectedKey,
  unplacedVisualizations,
  onSelect,
  onMove,
  onToggleWidth,
  onRemove,
  onAddText,
  onAddViz,
  onNewViz,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleAddText = () => {
    onAddText();
    setMenuOpen(false);
  };

  const handleNewViz = () => {
    onNewViz();
    setMenuOpen(false);
  };

  const handleAddViz = (vizId: number) => {
    onAddViz(vizId);
    setMenuOpen(false);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-dvrpc-gray-2">
          Outline
        </h4>
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="flex items-center gap-1 rounded border border-dvrpc-gray-5 bg-white px-2 py-1 text-xs text-dvrpc-gray-1 hover:bg-dvrpc-gray-6"
          >
            <Plus size={13} /> Add block
            <ChevronDown size={12} />
          </button>
          {menuOpen && (
            <>
              <button
                type="button"
                aria-label="Close add block menu"
                className="fixed inset-0 z-10 cursor-default"
                onClick={() => setMenuOpen(false)}
              />
              <div className="absolute right-0 z-20 mt-1 w-56 rounded-md border border-dvrpc-gray-6 bg-white p-1 shadow-lg">
                <button
                  type="button"
                  onClick={handleAddText}
                  className="block w-full rounded px-2 py-1.5 text-left text-xs text-dvrpc-gray-1 hover:bg-dvrpc-gray-6"
                >
                  Text block
                </button>
                <button
                  type="button"
                  onClick={handleNewViz}
                  className="block w-full rounded px-2 py-1.5 text-left text-xs text-dvrpc-gray-1 hover:bg-dvrpc-gray-6"
                >
                  New visualization
                </button>
                <div className="my-1 border-t border-dvrpc-gray-6" />
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-dvrpc-gray-4">
                  Existing visualizations
                </p>
                {unplacedVisualizations.length === 0 ? (
                  <p className="px-2 py-1 text-xs italic text-dvrpc-gray-4">
                    None available
                  </p>
                ) : (
                  <div className="max-h-48 overflow-y-auto">
                    {unplacedVisualizations.map((viz) => (
                      <button
                        key={viz.id}
                        type="button"
                        onClick={() => handleAddViz(viz.id)}
                        className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs text-dvrpc-gray-1 hover:bg-dvrpc-gray-6"
                      >
                        <span>Visualization {viz.id}</span>
                        <span className="text-dvrpc-gray-4">
                          {viz.file.type}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
        {isLoading ? (
          <p className="text-sm text-dvrpc-gray-3">Loading topic blocks...</p>
        ) : blocks.length === 0 ? (
          <p className="text-sm text-dvrpc-gray-3">
            No blocks yet. Use Add block to start.
          </p>
        ) : (
          blocks.map((block, index) => (
            <BlockListItem
              key={block.key}
              block={block}
              index={index}
              total={blocks.length}
              isSelected={block.key === selectedKey}
              onSelect={() => onSelect(block.key)}
              onMove={(direction) => onMove(block.key, direction)}
              onToggleWidth={() => onToggleWidth(block.key)}
              onRemove={() => onRemove(block.key)}
            />
          ))
        )}
      </div>
    </div>
  );
}
