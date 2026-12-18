"use client";

import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timeout = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timeout);
  }, [value, delay]);

  return debouncedValue;
}

export function getPreviewErrorMessage(error: unknown): string {
  if (!(error instanceof Error)) return "Unable to render preview.";
  const raw = error.message;
  const match = raw.match(/^API error \d+:\s*([\s\S]*)$/);
  const detailText = match ? match[1] : raw;
  try {
    const parsed = JSON.parse(detailText);
    if (parsed && typeof parsed === "object" && "detail" in parsed) {
      return String(parsed.detail);
    }
  } catch {
    // Not JSON; fall through to the raw message.
  }
  return detailText;
}
