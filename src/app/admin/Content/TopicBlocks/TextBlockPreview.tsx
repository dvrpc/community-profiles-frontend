"use client";

import MarkdownPreview from "../MarkdownPreview";
import PreviewError from "../PreviewError";
import { useDebouncedValue } from "../previewUtils";
import { useContentPreview } from "@/lib/hooks";
import { GeoLevel } from "@/types/types";

interface Props {
  file: string;
  geoLevel: GeoLevel;
  geoid: string | undefined;
}

export default function TextBlockPreview({
  file,
  geoLevel,
  geoid,
}: Props) {
  const debouncedFile = useDebouncedValue(file, 450);
  const {
    data: preview,
    error: previewError,
    isFetching: previewLoading,
  } = useContentPreview(debouncedFile, geoLevel, geoid);

  return (
    <div>
      {previewLoading && (
        <p className="mb-2 text-xs text-dvrpc-gray-4">Rendering...</p>
      )}
      {previewError ? (
        <PreviewError error={previewError} />
      ) : (
        <MarkdownPreview content={preview ?? ""} />
      )}
    </div>
  );
}
