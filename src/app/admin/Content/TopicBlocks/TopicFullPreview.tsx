"use client";

import TextBlockPreview from "./TextBlockPreview";
import VizBlockPreview from "./VizBlockPreview";
import {
  EditableTopicBlock,
  VizDraft,
  toVizPreviewFile,
} from "./utils";
import { GeoLevel, Viz, VizFile } from "@/types/types";
import { getBlockSpanClass } from "@/components/Content/blockLayout";

interface Props {
  blocks: EditableTopicBlock[];
  visualizations: Viz[];
  vizDrafts: Record<string, VizDraft>;
  geoLevel: GeoLevel;
  geoid: string | undefined;
}

export default function TopicFullPreview({
  blocks,
  visualizations,
  vizDrafts,
  geoLevel,
  geoid,
}: Props) {
  const vizById = new Map(visualizations.map((viz) => [viz.id, viz]));

  if (blocks.length === 0) {
    return (
      <p className="py-12 text-center text-sm text-dvrpc-gray-3">
        No blocks to preview yet.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
      {blocks.map((block) => {
        let visualizationFile: VizFile | null = null;
        if (block.type === "viz") {
          const draft = vizDrafts[block.key];
          visualizationFile = draft
            ? toVizPreviewFile(draft.text)
            : block.vizId !== null
              ? (vizById.get(block.vizId)?.file ?? null)
              : null;
        }

        return (
          <div
            key={block.key}
            className={getBlockSpanClass(block.width, block.type)}
          >
            {block.type === "text" ? (
              <TextBlockPreview
                file={block.file}
                geoLevel={geoLevel}
                geoid={geoid}
              />
            ) : (
              <VizBlockPreview
                vizId={block.vizId ?? undefined}
                visualizationFile={visualizationFile}
                geoLevel={geoLevel}
                geoid={geoid}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
