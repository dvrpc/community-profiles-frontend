"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import MarkdownEditor, {
  MarkdownEditorHandle,
} from "../MarkdownEditor/MarkdownEditor";
import VariableBrowser from "../MarkdownEditor/VariableBrowser";
import VersionControl from "../VersionControl";
import ContentWorkspace, {
  InspectorContent,
  InspectorTab,
} from "../Workspace/ContentWorkspace";
import { validateTemplate } from "../MarkdownEditor/utils";
import {
  useCreateVisualization,
  useDeleteVisualization,
  useTopicBlocks,
  useVariableSuggestions,
  useUpdateContent,
  useUpdateTopicBlocks,
  useUpdateVisualization,
  useVisualizations,
} from "@/lib/hooks";
import { Content, GeoLevel, Viz, VizFile } from "@/types/types";
import { useAdminToast } from "../../Toast/AdminToast";
import DeleteModal from "../../Components/DeleteModal";
import VizVersionControl from "../../Viz/VizVersionControl";
import BlockOutline from "./BlockOutline";
import TextBlockPreview from "./TextBlockPreview";
import TopicFullPreview from "./TopicFullPreview";
import VizBlockEditor, {
  VizBlockEditorHandle,
} from "./VizBlockEditor";
import VizBlockPreview from "./VizBlockPreview";
import {
  EditableTopicBlock,
  VizDraft,
  getSavedTextFiles,
  getVizUsedVariableContent,
  makeVizDraft,
  mergeSavedBlocks,
  parseVizJson,
  toBlockInput,
  toEditableBlock,
  toVizPreviewFile,
} from "./utils";

export interface TopicBlockEditorHandle {
  save: () => Promise<void>;
}

interface Props {
  topicId: number;
  geoLevel: GeoLevel;
  geoid: string | undefined;
  hasEdits: boolean;
  setHasEdits: (hasEdits: boolean) => void;
}

const TopicBlockEditor = forwardRef<TopicBlockEditorHandle, Props>(
  function TopicBlockEditor(
    { topicId, geoLevel, geoid, hasEdits, setHasEdits },
    ref,
  ) {
    const { data: session } = useSession();
    const queryClient = useQueryClient();
    const { showToast, showError } = useAdminToast();
    const { data: blockData, isLoading: blocksLoading } =
      useTopicBlocks(topicId);
    const { data: visualizations = [] } = useVisualizations(topicId);
    const { variables, isLoading: variablesLoading } =
      useVariableSuggestions(geoLevel);
    const updateBlocksMutation = useUpdateTopicBlocks();
    const updateContentMutation = useUpdateContent();
    const createVizMutation = useCreateVisualization();
    const updateVizMutation = useUpdateVisualization();
    const deleteVizMutation = useDeleteVisualization();

    const editorRef = useRef<MarkdownEditorHandle>(null);
    const vizEditorRef = useRef<VizBlockEditorHandle>(null);
    const loadedTopicRef = useRef<number | null>(null);
    const newBlockCounterRef = useRef(0);

    const [blocks, setBlocks] = useState<EditableTopicBlock[]>([]);
    const [vizDrafts, setVizDrafts] = useState<Record<string, VizDraft>>({});
    const [selectedKey, setSelectedKey] = useState<string | null>(null);
    const [inspectorTab, setInspectorTab] =
      useState<InspectorTab>("preview");
    const [selectedVizHistoryFile, setSelectedVizHistoryFile] =
      useState<VizFile | null>(null);
    const [saving, setSaving] = useState(false);
    const [vizDeleteTarget, setVizDeleteTarget] = useState<Viz | null>(null);

    const variableNames = useMemo(
      () => new Set(variables.map((variable) => variable.name)),
      [variables],
    );
    const selectedBlock = useMemo(
      () => blocks.find((block) => block.key === selectedKey) ?? null,
      [blocks, selectedKey],
    );
    const selectedViz =
      selectedBlock?.type === "viz" && selectedBlock.vizId !== null
        ? visualizations.find((viz) => viz.id === selectedBlock.vizId)
        : undefined;
    const issues = useMemo(
      () =>
        selectedBlock?.type === "text"
          ? validateTemplate(selectedBlock.file, variableNames)
          : [],
      [selectedBlock, variableNames],
    );

    const getVizDraft = (
      block: EditableTopicBlock,
    ): VizDraft | undefined => {
      if (block.type !== "viz") return undefined;
      const existing = vizDrafts[block.key];
      if (existing) return existing;
      if (block.vizId === null) return makeVizDraft();
      const viz = visualizations.find((item) => item.id === block.vizId);
      return viz ? makeVizDraft(viz.file, viz.source_ids) : undefined;
    };

    const selectedDraft =
      selectedBlock?.type === "viz"
        ? getVizDraft(selectedBlock)
        : undefined;

    useEffect(() => {
      loadedTopicRef.current = null;
      setBlocks([]);
      setVizDrafts({});
      setSelectedKey(null);
      setInspectorTab("preview");
      setHasEdits(false);
    }, [topicId, setHasEdits]);

    useEffect(() => {
      if (!blockData || loadedTopicRef.current === topicId) return;
      loadedTopicRef.current = topicId;
      const editable = blockData.map(toEditableBlock);
      setBlocks(editable);
      setSelectedKey(
        editable.find((block) => block.type === "text")?.key ??
          editable[0]?.key ??
          null,
      );
      setHasEdits(false);
    }, [blockData, topicId, setHasEdits]);

    useEffect(() => {
      setVizDrafts((prev) => {
        let changed = false;
        const next = { ...prev };
        const blockKeys = new Set(
          blocks.filter((block) => block.type === "viz").map((block) => block.key),
        );
        for (const key of Object.keys(next)) {
          if (!blockKeys.has(key)) {
            delete next[key];
            changed = true;
          }
        }

        for (const block of blocks) {
          if (block.type !== "viz") continue;
          const viz =
            block.vizId === null
              ? undefined
              : visualizations.find((item) => item.id === block.vizId);
          if (next[block.key]) continue;
          if (block.vizId === null) {
            next[block.key] = makeVizDraft();
            changed = true;
          } else if (viz) {
            next[block.key] = makeVizDraft(viz.file, viz.source_ids);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, [blocks, visualizations]);

    useEffect(() => {
      setSelectedVizHistoryFile(null);
    }, [selectedBlock?.key]);

    const updateBlock = (
      key: string,
      changes: Partial<EditableTopicBlock>,
    ) => {
      setBlocks((prev) =>
        prev.map((block) =>
          block.key === key ? { ...block, ...changes } : block,
        ),
      );
      setHasEdits(true);
    };

    const updateVizDraft = (key: string, draft: VizDraft) => {
      setVizDrafts((prev) => ({ ...prev, [key]: draft }));
      setHasEdits(true);
    };

    const moveBlock = (key: string, direction: -1 | 1) => {
      setBlocks((prev) => {
        const index = prev.findIndex((block) => block.key === key);
        const nextIndex = index + direction;
        if (
          index === -1 ||
          nextIndex < 0 ||
          nextIndex >= prev.length
        ) {
          return prev;
        }
        const next = [...prev];
        [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
        return next;
      });
      setHasEdits(true);
    };

    const removeBlock = (key: string) => {
      if (blocks.length <= 1) return;
      setBlocks((prev) => {
        const index = prev.findIndex((block) => block.key === key);
        const next = prev.filter((block) => block.key !== key);
        if (selectedKey === key) {
          setSelectedKey(
            next[Math.min(index, next.length - 1)]?.key ?? null,
          );
        }
        return next;
      });
      setHasEdits(true);
    };

    const toggleBlockWidth = (key: string) => {
      const block = blocks.find((item) => item.key === key);
      if (!block) return;
      updateBlock(key, {
        width: block.width === "full" ? "half" : "full",
      });
    };

    const addBlock = (
      type: EditableTopicBlock["type"],
      vizId: number | null = null,
    ) => {
      const key = `new-${Date.now()}-${newBlockCounterRef.current++}`;
      const newBlock: EditableTopicBlock = {
        key,
        id: null,
        type,
        width: "full",
        contentId: null,
        file: "",
        vizId: type === "viz" ? vizId : null,
      };
      setBlocks((prev) => [...prev, newBlock]);
      if (type === "viz" && vizId === null) {
        setVizDrafts((prev) => ({ ...prev, [key]: makeVizDraft() }));
      }
      setSelectedKey(key);
      setHasEdits(true);
    };

    const confirmDeleteViz = async () => {
      if (!vizDeleteTarget) return;
      if (blocks.length <= 1) {
        showError(
          new Error("A topic must have at least one block."),
          "Cannot delete visualization",
        );
        setVizDeleteTarget(null);
        return;
      }
      const target = vizDeleteTarget;
      try {
        await deleteVizMutation.mutateAsync(target.id);
        setBlocks((prev) => {
          const next = prev.filter(
            (block) =>
              !(block.type === "viz" && block.vizId === target.id),
          );
          setSelectedKey((current) =>
            current && next.some((block) => block.key === current)
              ? current
              : (next[0]?.key ?? null),
          );
          return next;
        });
        setHasEdits(true);
        showToast(`Visualization (ID: ${target.id}) deleted successfully.`);
        setVizDeleteTarget(null);
      } catch (error) {
        showError(
          error,
          `Failed to delete visualization (ID: ${target.id})`,
        );
      }
    };

    const revertVizHistory = async (file: VizFile) => {
      if (!selectedViz) return;
      const user = session?.user?.name;
      if (!user) return;
      try {
        await updateVizMutation.mutateAsync({
          id: selectedViz.id,
          viz: {
            file: JSON.stringify(file),
            last_edited_by: user,
          },
        });
        setSelectedVizHistoryFile(null);
        setVizDrafts((prev) => {
          const next = { ...prev };
          for (const block of blocks) {
            if (block.type !== "viz" || block.vizId !== selectedViz.id) {
              continue;
            }
            const existing = next[block.key];
            next[block.key] = makeVizDraft(file, existing?.sourceIds);
          }
          return next;
        });
        showToast(
          `Visualization (ID: ${selectedViz.id}) reverted successfully.`,
        );
      } catch (error) {
        showError(
          error,
          `Failed to revert visualization (ID: ${selectedViz.id})`,
        );
      }
    };

    const handleSelectVizHistory = (file: VizFile) => {
      setSelectedVizHistoryFile(file);
      setInspectorTab("preview");
    };

    const persistVizDrafts = async (user: string) => {
      let workingBlocks = blocks;
      const nextDrafts = { ...vizDrafts };

      for (const block of blocks) {
        if (block.type !== "viz") continue;
        const draft = getVizDraft(block);
        if (!draft) continue;
        const parsed = parseVizJson(draft.text);
        if (!parsed) continue;
        const file = JSON.stringify(parsed);

        if (block.vizId === null) {
          const newId = await createVizMutation.mutateAsync({
            viz: {
              file,
              topic_id: topicId,
              last_edited_by: user,
              sort_weight: 0,
              source_ids: draft.sourceIds,
            },
          });
          workingBlocks = workingBlocks.map((item) =>
            item.key === block.key ? { ...item, vizId: newId } : item,
          );
          nextDrafts[block.key] = { ...draft, dirty: false };
        } else if (draft.dirty) {
          await updateVizMutation.mutateAsync({
            id: block.vizId,
            viz: {
              file,
              last_edited_by: user,
              source_ids: draft.sourceIds,
            },
          });
          nextDrafts[block.key] = { ...draft, dirty: false };
        }
      }

      return { workingBlocks, nextDrafts };
    };

    const save = async () => {
      if (!hasEdits || saving) return;
      if (blocks.length === 0) {
        showError(
          new Error("A topic must have at least one block."),
          "Save failed",
        );
        return;
      }
      const user = session?.user?.name;
      if (!user) {
        showError(new Error("You must be signed in to save."), "Save failed");
        return;
      }

      for (const block of blocks) {
        if (block.type !== "viz") continue;
        const draft = getVizDraft(block);
        if (draft && !parseVizJson(draft.text)) {
          showError(
            new Error(
              "Fix JSON errors in visualization blocks before saving.",
            ),
            "Save failed",
          );
          return;
        }
      }

      setSaving(true);
      try {
        const { workingBlocks, nextDrafts } =
          await persistVizDrafts(user);

        const savedLayout = await updateBlocksMutation.mutateAsync({
          topicId,
          blocks: workingBlocks.map(toBlockInput),
        });
        const merged = mergeSavedBlocks(savedLayout, workingBlocks);
        const savedFiles = getSavedTextFiles(savedLayout);

        for (const block of merged) {
          if (block.type !== "text" || block.contentId === null) continue;
          const savedFile = savedFiles.get(block.contentId) ?? "";
          if (block.file === savedFile) continue;
          await updateContentMutation.mutateAsync({
            id: block.contentId,
            payload: { file: block.file, last_edited_by: user },
          });
          savedFiles.set(block.contentId, block.file);
        }

        const mergedKeys = new Set(merged.map((block) => block.key));
        for (const key of Object.keys(nextDrafts)) {
          if (!mergedKeys.has(key)) delete nextDrafts[key];
        }

        setBlocks(merged);
        setVizDrafts(nextDrafts);
        setHasEdits(false);
        showToast("Topic content saved successfully.");
        queryClient.invalidateQueries({
          queryKey: ["topic-blocks", topicId],
        });
      } catch (error) {
        showError(error, "Failed to save topic content");
      } finally {
        setSaving(false);
      }
    };

    useImperativeHandle(ref, () => ({ save }));

    const placedVizIds = new Set(
      blocks
        .filter((block) => block.type === "viz")
        .map((block) => block.vizId),
    );
    const unplacedVisualizations = visualizations.filter(
      (viz) => !placedVizIds.has(viz.id),
    );
    const historyContent: Content | null =
      selectedBlock?.type === "text" && selectedBlock.contentId !== null
        ? {
            id: selectedBlock.contentId,
            file: selectedBlock.file,
            updated_at: selectedBlock.contentMeta?.updated_at
              ? new Date(selectedBlock.contentMeta.updated_at)
              : new Date(),
            last_edited_by:
              selectedBlock.contentMeta?.last_edited_by ?? "",
          }
        : null;

    const composer =
      selectedBlock?.type === "text" ? (
        <MarkdownEditor
          key={selectedBlock.key}
          ref={editorRef}
          value={selectedBlock.file}
          variables={variables}
          variableNames={variableNames}
          handleChange={(file) =>
            updateBlock(selectedBlock.key, { file })
          }
        />
      ) : selectedBlock?.type === "viz" ? (
        selectedDraft ? (
          <VizBlockEditor
            key={selectedBlock.key}
            ref={vizEditorRef}
            vizId={selectedBlock.vizId}
            draft={selectedDraft}
            variables={variables}
            onChange={(draft) =>
              updateVizDraft(selectedBlock.key, draft)
            }
            onDelete={
              selectedViz
                ? () => setVizDeleteTarget(selectedViz)
                : undefined
            }
            deleteDisabled={blocks.length <= 1}
          />
        ) : (
          <div className="flex min-h-0 flex-1 items-center justify-center text-sm text-dvrpc-gray-3">
            Loading visualization...
          </div>
        )
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center text-sm text-dvrpc-gray-3">
          Select a block in the outline, or add a new block.
        </div>
      );

    let inspector: InspectorContent;
    if (selectedBlock?.type === "text") {
      inspector = {
        preview: (
          <TextBlockPreview
            key={selectedBlock.key}
            file={selectedBlock.file}
            geoLevel={geoLevel}
            geoid={geoid}
          />
        ),
        history: historyContent ? (
          <VersionControl
            content={historyContent}
            handleClick={(file) =>
              updateBlock(selectedBlock.key, { file })
            }
          />
        ) : (
          <p className="p-2 text-sm text-dvrpc-gray-3">
            Save the layout to start tracking history for this text block.
          </p>
        ),
        variables: (
          <VariableBrowser
            variables={variables}
            isLoading={variablesLoading}
            content={selectedBlock.file}
            onInsert={(name) => editorRef.current?.insertVariable(name)}
          />
        ),
      };
    } else if (selectedBlock?.type === "viz") {
      const previewFile =
        selectedVizHistoryFile ??
        (selectedDraft ? toVizPreviewFile(selectedDraft.text) : null);
      inspector = {
        preview: (
          <VizBlockPreview
            vizId={selectedViz?.id}
            visualizationFile={previewFile}
            geoLevel={geoLevel}
            geoid={geoid}
            isHistorical={selectedVizHistoryFile !== null}
          />
        ),
        history: selectedViz ? (
          <VizVersionControl
            viz={selectedViz}
            onSelectHistory={handleSelectVizHistory}
            onRevert={revertVizHistory}
          />
        ) : (
          <p className="p-2 text-sm text-dvrpc-gray-3">
            Save the content to start tracking history for this
            visualization.
          </p>
        ),
        variables: (
          <VariableBrowser
            variables={variables}
            isLoading={variablesLoading}
            content={getVizUsedVariableContent(
              selectedDraft?.text ?? "",
            )}
            onInsert={(name) =>
              vizEditorRef.current?.insertVariable(name)
            }
          />
        ),
      };
    } else {
      inspector = {
        preview: (
          <p className="p-2 text-sm text-dvrpc-gray-3">
            Select a block to see its preview.
          </p>
        ),
      };
    }

    const isPending =
      saving ||
      updateBlocksMutation.isPending ||
      updateContentMutation.isPending ||
      createVizMutation.isPending ||
      updateVizMutation.isPending ||
      deleteVizMutation.isPending;

    return (
      <>
        <ContentWorkspace
          title="Topic Content"
          status={
            issues.length > 0 ? (
              <span
                className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
                title={issues.map((issue) => issue.message).join("\n")}
              >
                {issues.length} {issues.length === 1 ? "issue" : "issues"}
              </span>
            ) : undefined
          }
          hasEdits={hasEdits}
          isPending={isPending}
          onSave={save}
          outline={
            <BlockOutline
              blocks={blocks}
              isLoading={blocksLoading}
              selectedKey={selectedKey}
              unplacedVisualizations={unplacedVisualizations}
              onSelect={setSelectedKey}
              onMove={moveBlock}
              onToggleWidth={toggleBlockWidth}
              onRemove={removeBlock}
              onAddText={() => addBlock("text")}
              onAddViz={(vizId) => addBlock("viz", vizId)}
              onNewViz={() => addBlock("viz")}
            />
          }
          composer={composer}
          inspector={inspector}
          fullPreview={
            <TopicFullPreview
              blocks={blocks}
              visualizations={visualizations}
              vizDrafts={vizDrafts}
              geoLevel={geoLevel}
              geoid={geoid}
            />
          }
          tab={inspectorTab}
          onTabChange={setInspectorTab}
        />

        <DeleteModal
          open={vizDeleteTarget !== null}
          paragraphs={[
            `Are you sure you want to delete visualization ${vizDeleteTarget?.id ?? ""}?`,
          ]}
          onCancel={() => setVizDeleteTarget(null)}
          onConfirm={confirmDeleteViz}
        />
      </>
    );
  },
);

export default TopicBlockEditor;
