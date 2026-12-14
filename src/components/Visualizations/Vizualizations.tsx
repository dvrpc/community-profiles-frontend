"use client";

import { GeoLevel, Viz } from "@/types/types";
import VizMap from "./VizMap/VizMap";
import VegaChart from "./Chart/VegaChart";
import { useTopicVisualizations } from "./useTopicVisualizations";

interface Props {
  topicId: number;
  geoLevel: GeoLevel;
  geoid: string;
  buffer_bbox: string;
}

interface VizRendererProps {
  viz: Viz;
  geoLevel: GeoLevel;
  geoid: string;
  buffer_bbox: string;
}

export function VizRenderer({
  viz,
  geoLevel,
  geoid,
  buffer_bbox,
}: VizRendererProps) {
  if (viz.file.type == "map") {
    return (
      <VizMap
        features={viz.file.features}
        legendOverride={viz.file.legendOverride}
        alt={viz.file.alt}
        buffer_box={buffer_bbox}
        geoLevel={geoLevel}
        geoid={geoid}
      />
    );
  }
  if (viz.file.type == "chart") {
    return <VegaChart spec={viz.file.schema} />;
  }
  return null;
}

export default function Visualizations(props: Props) {
  const { topicId, geoLevel, geoid, buffer_bbox } = props;
  const { ref, visualizations } = useTopicVisualizations(
    topicId,
    geoLevel,
    geoid,
  );

  return (
    <div ref={ref}>
      {visualizations.map((viz) => (
        <VizRenderer
          key={viz.id}
          viz={viz}
          geoLevel={geoLevel}
          geoid={geoid}
          buffer_bbox={buffer_bbox}
        />
      ))}
    </div>
  );
}
