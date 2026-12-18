import { getPreviewErrorMessage } from "./previewUtils";

interface Props {
  error: unknown;
}

export default function PreviewError({ error }: Props) {
  return (
    <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <p className="font-medium">Preview error</p>
      <p className="mt-1 whitespace-pre-wrap break-words">
        {getPreviewErrorMessage(error)}
      </p>
    </div>
  );
}
