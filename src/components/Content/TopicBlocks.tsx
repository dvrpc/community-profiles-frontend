"use client";

import { GeoLevel, TopicBlock, Viz } from "@/types/types";
import { VizRenderer } from "../Visualizations/Vizualizations";
import { useTopicVisualizations } from "../Visualizations/useTopicVisualizations";

interface Props {
  topicId: number;
  blocks: TopicBlock[];
  geoLevel: GeoLevel;
  geoid: string;
  buffer_bbox: string;
}

interface BlockContentProps {
  block: TopicBlock;
  viz: Viz | undefined;
  geoLevel: GeoLevel;
  geoid: string;
  buffer_bbox: string;
}

function BlockContent({
  block,
  viz,
  geoLevel,
  geoid,
  buffer_bbox,
}: BlockContentProps) {
  if (block.type === "text") {
    return (
      <div
        className="flex flex-col gap-4"
        dangerouslySetInnerHTML={{ __html: block.html }}
      />
    );
  }
  if (!viz) {
    return (
      <p className="text-sm italic text-dvrpc-gray-3">
        Loading visualization...
      </p>
    );
  }
  return (
    <VizRenderer
      viz={viz}
      geoLevel={geoLevel}
      geoid={geoid}
      buffer_bbox={buffer_bbox}
    />
  );
}

export default function TopicBlocks({
  topicId,
  blocks,
  geoLevel,
  geoid,
  buffer_bbox,
}: Props) {
  const hasVizBlocks = blocks.some((block) => block.type === "viz");
  const { ref, visualizations } = useTopicVisualizations(
    topicId,
    geoLevel,
    geoid,
    hasVizBlocks,
  );
  const vizById = new Map(visualizations.map((viz) => [viz.id, viz]));

  return (
    <div ref={ref} className="grid grid-cols-1 gap-6 md:grid-cols-12">
      {blocks.map((block) => (
        <div
          key={block.id}
          className={
            block.width === "half" ? "md:col-span-6" : "md:col-span-12"
          }
        >
          <BlockContent
            block={block}
            viz={block.type === "viz" ? vizById.get(block.viz_id) : undefined}
            geoLevel={geoLevel}
            geoid={geoid}
            buffer_bbox={buffer_bbox}
          />
        </div>
      ))}
    </div>
  );
}
