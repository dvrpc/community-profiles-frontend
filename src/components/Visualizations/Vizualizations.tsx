"use client";

import { GeoLevel, Viz } from "@/types/types";
import VizMap from "./VizMap/VizMap";
import VegaChart from "./Chart/VegaChart";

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
