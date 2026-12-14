import {
  AdminTopicBlock,
  AdminTopicTextBlock,
  BlockWidth,
  TopicBlockInput,
  VizFile,
} from "@/types/types";

export interface EditableTopicBlock {
  key: string;
  id: number | null;
  type: "text" | "viz";
  width: BlockWidth;
  contentId: number | null;
  file: string;
  contentMeta?: AdminTopicTextBlock["content"];
  vizId: number | null;
}

export interface VizDraft {
  text: string;
  sourceIds: number[];
  dirty: boolean;
}

function formatVizJson(data: unknown): string {
  try {
    return JSON.stringify(data, null, 2);
  } catch {
    return "{}";
  }
}

export function makeVizDraft(
  file: unknown = {},
  sourceIds: number[] = [],
): VizDraft {
  return {
    text: formatVizJson(file),
    sourceIds: [...sourceIds],
    dirty: false,
  };
}

export function parseVizJson(text: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function toVizPreviewFile(text: string): VizFile | null {
  const parsed = parseVizJson(text);
  return parsed ? (parsed as unknown as VizFile) : null;
}

function getChartVariableNames(data: Record<string, unknown>): string[] {
  if (data.type !== "chart") return [];
  const targetField = data.target_field;
  const schema = data.schema as Record<string, unknown> | undefined;
  const schemaData = schema?.data as Record<string, unknown> | undefined;
  const values = schemaData?.values;
  if (typeof targetField !== "string" || !Array.isArray(values)) return [];

  const names = new Set<string>();
  for (const row of values) {
    if (!row || typeof row !== "object") continue;
    const value = (row as Record<string, unknown>)[targetField];
    if (typeof value === "string" && value) names.add(value);
  }
  return Array.from(names);
}

export function getVizUsedVariableContent(text: string): string {
  const data = parseVizJson(text);
  if (!data) return "";
  return getChartVariableNames(data)
    .map((name) => `{{ ${name} }}`)
    .join(" ");
}

export function getUnknownVizVariables(
  text: string,
  variableNames: Set<string>,
): string[] {
  const data = parseVizJson(text);
  if (!data) return [];
  return getChartVariableNames(data).filter(
    (name) => !variableNames.has(name),
  );
}

export function toEditableBlock(block: AdminTopicBlock): EditableTopicBlock {
  if (block.type === "text") {
    return {
      key: `block-${block.id}`,
      id: block.id,
      type: "text",
      width: block.width,
      contentId: block.content_id,
      file: block.content.file,
      contentMeta: block.content,
      vizId: null,
    };
  }
  return {
    key: `block-${block.id}`,
    id: block.id,
    type: "viz",
    width: block.width,
    contentId: null,
    file: "",
    vizId: block.viz_id,
  };
}

export function toBlockInput(block: EditableTopicBlock): TopicBlockInput {
  return {
    id: block.id ?? undefined,
    type: block.type,
    width: block.width,
    content_id:
      block.type === "text" ? block.contentId ?? undefined : undefined,
    viz_id: block.type === "viz" ? block.vizId ?? undefined : undefined,
  };
}

export function mergeSavedBlocks(
  savedBlocks: AdminTopicBlock[],
  previousBlocks: EditableTopicBlock[],
): EditableTopicBlock[] {
  return savedBlocks.map((savedBlock, index) => {
    const previous = previousBlocks[index];
    const editable = toEditableBlock(savedBlock);
    if (savedBlock.type === "text" && previous?.type === "text") {
      return { ...editable, key: previous.key, file: previous.file };
    }
    return { ...editable, key: previous?.key ?? editable.key };
  });
}

export function getSavedTextFiles(
  blocks: AdminTopicBlock[],
): Map<number, string> {
  return new Map(
    blocks
      .filter((block): block is AdminTopicTextBlock => block.type === "text")
      .map((block) => [block.content_id, block.content.file]),
  );
}
