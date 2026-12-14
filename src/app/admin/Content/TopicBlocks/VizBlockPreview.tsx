"use client";

import VizPreview from "../../Viz/VizPreview";
import PreviewError from "../PreviewError";
import { useProfile, useVizPreview } from "@/lib/hooks";
import { GeoLevel, VizFile } from "@/types/types";

interface Props {
  vizId?: number;
  visualizationFile: VizFile | null;
  geoLevel: GeoLevel;
  geoid: string | undefined;
  isHistorical?: boolean;
}

export default function VizBlockPreview({
  vizId,
  visualizationFile,
  geoLevel,
  geoid,
  isHistorical = false,
}: Props) {
  const { data: profile } = useProfile(geoLevel, geoid);
  const {
    data: preview,
    error: previewError,
  } = useVizPreview(visualizationFile, geoLevel, geoid);

  if (!visualizationFile) {
    return (
      <p className="text-sm italic text-dvrpc-gray-3">
        No visualization data.
      </p>
    );
  }

  return (
    <div>
      {isHistorical && (
        <p className="mb-2 text-xs text-dvrpc-gray-4">
          Previewing a historical version.
        </p>
      )}
      {previewError ? (
        <PreviewError error={previewError} />
      ) : profile && preview ? (
        <div className="rounded-md border border-dvrpc-gray-6">
          <VizPreview
            id={vizId}
            visualization={preview}
            buffer_bbox={profile.geography.buffer_bbox}
            geoLevel={geoLevel}
            geoid={profile.geography.geoid}
          />
        </div>
      ) : (
        <p className="text-sm text-dvrpc-gray-3">
          Loading visualization preview...
        </p>
      )}
    </div>
  );
}
