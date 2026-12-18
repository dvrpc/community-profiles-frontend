import { BlockWidth, TopicBlock } from "@/types/types";

export function getBlockSpanClass(
  width: BlockWidth,
  type: TopicBlock["type"],
): string {
  if (width === "full") return "md:col-span-12";
  return type === "text" ? "md:col-span-4" : "md:col-span-8";
}
