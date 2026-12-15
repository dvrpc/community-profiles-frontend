"use client";

import { useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2, Loader2 } from "lucide-react";
import DeleteModal from "../Components/DeleteModal";
import Button from "@/components/Buttons/Button";
import IconButton from "@/components/Buttons/IconButton";
import {
  useComputedVariables,
  useCreateComputedVariable,
  useDeleteComputedVariable,
  useRefreshAllComputedVariables,
  useRefreshComputedVariable,
  useUpdateComputedVariable,
} from "@/lib/hooks";
import { ComputedVariable, ComputedVariableForm } from "@/types/types";
import ComputedVariableModal from "./ComputedVariableModal";
import { useAdminToast } from "../Toast/AdminToast";

export default function ComputedVariableEditor() {
  const { data: variables, isLoading } = useComputedVariables();
  const { mutate: createMutation } = useCreateComputedVariable();
  const { mutate: updateMutation } = useUpdateComputedVariable();
  const { mutate: deleteMutation } = useDeleteComputedVariable();
  const { mutate: refreshOneMutation } = useRefreshComputedVariable();
  const { mutate: refreshAllMutation } = useRefreshAllComputedVariables();
  const { showToast, showError } = useAdminToast();

  const [editing, setEditing] = useState<ComputedVariable | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ComputedVariable | null>(
    null,
  );

  const handleMutationSuccess = (saved: ComputedVariable, action: string) => {
    if (saved.last_error) {
      showError(
        new Error(saved.last_error),
        `Computed variable "${saved.name}" ${action}, but refresh failed`,
      );
    } else {
      showToast(
        `Computed variable "${saved.name}" ${action} and refreshed successfully.`,
      );
    }
  };

  const handleSave = (form: ComputedVariableForm) => {
    const { id, ...variableBody } = form;
    if (!id) {
      createMutation(variableBody, {
        onSuccess: (saved) => handleMutationSuccess(saved, "created"),
        onError: (error) =>
          showError(
            error,
            `Failed to create computed variable "${variableBody.name}"`,
          ),
      });
    } else {
      updateMutation(
        { id, variable: variableBody },
        {
          onSuccess: (saved) => handleMutationSuccess(saved, "saved"),
          onError: (error) =>
            showError(
              error,
              `Failed to save computed variable "${variableBody.name}"`,
            ),
        },
      );
    }
    setEditing(null);
    setShowModal(false);
  };

  const handleRefreshOne = (variable: ComputedVariable) => {
    refreshOneMutation(variable.id, {
      onSuccess: (saved) => handleMutationSuccess(saved, "re-run"),
      onError: (error) =>
        showError(error, `Failed to re-run "${variable.name}"`),
    });
  };

  const handleRefreshAll = () => {
    refreshAllMutation(undefined, {
      onSuccess: () => showToast("Computed variables re-run."),
      onError: (error) => showError(error, "Failed to re-run computed variables"),
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteMutation(deleteTarget.id, {
      onSuccess: () =>
        showToast(`Computed variable "${deleteTarget.name}" deleted.`),
      onError: (error) =>
        showError(error, `Failed to delete "${deleteTarget.name}"`),
    });
    setDeleteTarget(null);
  };

  const sortedVariables = [...(variables ?? [])].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  return (
    <>
      <div className="h-full overflow-auto p-4">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-baseline gap-4">
            <h1 className="text-2xl font-semibold text-gray-800">
              Computed Variables
            </h1>
            {isLoading && (
              <Loader2
                className="animate-spin text-dvrpc-blue-3"
                size={24}
              />
            )}
            {variables && (
              <span className="text-sm text-dvrpc-gray-2">
                {sortedVariables.length} variables
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <Button handleClick={handleRefreshAll} type="secondary">
              <RefreshCw size={16} /> Re-run All Computed Variables
            </Button>
            <Button
              handleClick={() => {
                setEditing(null);
                setShowModal(true);
              }}
              type="primary"
            >
              <Plus size={18} /> Add Computed Variable
            </Button>
          </div>
        </div>

        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-sm">
            <thead>
              <tr className="bg-dvrpc-gray-7 text-left text-xs uppercase tracking-wide">
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Concept</th>
                <th className="px-3 py-2">Engine</th>
                <th className="px-3 py-2">Scope</th>
                <th className="px-3 py-2">Run Mode</th>
                <th className="px-3 py-2">Last Updated</th>
                <th className="px-3 py-2 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedVariables.map((variable) => (
                <tr
                  key={variable.id}
                  className="border-b transition hover:bg-gray-50"
                >
                  <td className="px-3 py-2">
                    <div className="font-mono text-xs font-medium text-dvrpc-blue-1">
                      {variable.name}
                    </div>
                    {variable.last_error && (
                      <div
                        className="max-w-xs truncate text-xs text-red-600"
                        title={variable.last_error}
                      >
                        Error: {variable.last_error}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">{variable.concept || "—"}</td>
                  <td className="px-3 py-2 uppercase">{variable.engine}</td>
                  <td className="px-3 py-2">{variable.scope_level}</td>
                  <td className="px-3 py-2">{variable.run_mode}</td>
                  <td className="px-3 py-2">
                    {variable.last_updated
                      ? new Date(variable.last_updated).toLocaleString()
                      : "—"}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <IconButton
                        handleClick={() => handleRefreshOne(variable)}
                        description="Re-run Computed Variable"
                        icon={
                          <RefreshCw
                            size={16}
                            className="text-dvrpc-blue-3"
                          />
                        }
                      />
                      <IconButton
                        handleClick={() => {
                          setEditing(variable);
                          setShowModal(true);
                        }}
                        description="Edit Computed Variable"
                        icon={
                          <Pencil size={16} className="text-dvrpc-blue-3" />
                        }
                      />
                      <IconButton
                        handleClick={() => setDeleteTarget(variable)}
                        description="Delete Computed Variable"
                        icon={<Trash2 size={16} color="red" />}
                      />
                    </div>
                  </td>
                </tr>
              ))}
              {!isLoading && sortedVariables.length === 0 && (
                <tr>
                  <td
                    colSpan={7}
                    className="px-3 py-6 text-center text-dvrpc-gray-3"
                  >
                    No computed variables defined yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <ComputedVariableModal
          initialData={editing}
          onCancel={() => setShowModal(false)}
          onSave={handleSave}
        />
      )}

      <DeleteModal
        open={deleteTarget !== null}
        paragraphs={[
          `Are you sure you want to delete the computed variable: "${deleteTarget?.name}"?`,
          "This removes its cached values from all profiles that use it.",
        ]}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
