"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Loader2 } from "lucide-react";
import Button from "@/components/Buttons/Button";
import GeographySelect from "../Components/GeographySelect";
import { getPreviewErrorMessage } from "../Content/previewUtils";
import { useTestComputedVariable } from "@/lib/hooks";
import {
  ComputedVariable,
  ComputedVariableBase,
  ComputedVariableForm,
  GeoLevel,
} from "@/types/types";

interface Props {
  initialData: ComputedVariable | null;
  onCancel: () => void;
  onSave: (variable: ComputedVariableForm) => void;
}

const emptyForm: ComputedVariableForm = {
  name: "",
  description: "",
  concept: "",
  engine: "internal",
  scope_level: "global",
  run_mode: "batch",
  definition: "",
  value_type: "json",
};

const NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

export default function ComputedVariableModal(props: Props) {
  const { initialData, onCancel, onSave } = props;
  const { data: session } = useSession();
  const [form, setForm] = useState<ComputedVariableForm>(
    initialData ?? emptyForm,
  );
  const [testGeoid, setTestGeoid] = useState("");
  const [error, setError] = useState("");
  const {
    mutate: testMutation,
    data: testData,
    status: testStatus,
    error: testError,
  } = useTestComputedVariable();

  useEffect(() => {
    setForm(initialData ?? emptyForm);
    setTestGeoid("");
    setError("");
  }, [initialData]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setError("");
  };

  const buildBase = (): ComputedVariableBase => ({
    name: form.name.trim(),
    description: form.description,
    concept: form.concept,
    engine: form.engine,
    scope_level: form.scope_level,
    run_mode: form.run_mode,
    definition: form.definition,
    value_type: form.value_type,
    last_edited_by: session?.user?.name,
  });

  const validate = (requireName = true): boolean => {
    if (requireName && !NAME_PATTERN.test(form.name.trim())) {
      setError(
        "Name is required and must start with a letter or underscore, using only letters, numbers, and underscores.",
      );
      return false;
    }
    if (!form.definition.trim()) {
      setError("SQL definition is required.");
      return false;
    }
    if (
      form.scope_level === "global" &&
      form.run_mode === "per_geography"
    ) {
      setError("Computed variables cannot use per_geography mode when scope is global.");
      return false;
    }
    if (form.engine === "ckan" && form.run_mode === "per_geography") {
      setError("CKAN queries do not support per_geography mode.");
      return false;
    }
    return true;
  };

  const handleTest = () => {
    if (!validate()) return;
    setError("");
    testMutation({
      ...buildBase(),
      geoid: testGeoid || undefined,
    });
  };

  const handleSaveClick = () => {
    if (!validate()) return;
    setError("");
    onSave({
      ...buildBase(),
      id: form.id,
    });
  };

  const isTestPending = testStatus === "pending";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="h-9/10 max-h-[90vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white p-6 shadow-xl">
        <h2 className="mb-4 text-xl font-semibold">
          {initialData ? "Edit Computed Variable" : "New Computed Variable"}
        </h2>
        {error && <p className="mb-2 text-red-600">{error}</p>}
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block font-medium">
                Name <span className="text-red-600">*</span>
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="top_commercial_munis"
                className="w-full rounded-lg border p-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Concept</label>
              <input
                name="concept"
                value={form.concept ?? ""}
                onChange={handleChange}
                placeholder="Land Use"
                className="w-full rounded-lg border p-2"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Description</label>
            <textarea
              name="description"
              value={form.description ?? ""}
              onChange={handleChange}
              className="h-20 w-full rounded-lg border p-2"
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block font-medium">
                Engine <span className="text-red-600">*</span>
              </label>
              <select
                name="engine"
                value={form.engine}
                onChange={handleChange}
                className="w-full cursor-pointer rounded-lg border p-2"
              >
                <option value="internal">Internal (app DB)</option>
                <option value="gis">GIS database</option>
                <option value="ckan">CKAN datastore</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">
                Scope <span className="text-red-600">*</span>
              </label>
              <select
                name="scope_level"
                value={form.scope_level}
                onChange={handleChange}
                className="w-full cursor-pointer rounded-lg border p-2"
              >
                <option value="global">Global</option>
                <option value="region">Region</option>
                <option value="county">County</option>
                <option value="municipality">Municipality</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">
                Run Mode <span className="text-red-600">*</span>
              </label>
              <select
                name="run_mode"
                value={form.run_mode}
                onChange={handleChange}
                className="w-full cursor-pointer rounded-lg border p-2"
              >
                <option value="batch">Batch</option>
                <option value="per_geography">Per geography</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">
              SQL Definition <span className="text-red-600">*</span>
            </label>
            <textarea
              name="definition"
              value={form.definition}
              onChange={handleChange}
              spellCheck={false}
              className="h-64 w-full rounded-lg border p-2 font-mono text-sm"
            />
            <div className="mt-1 space-y-1 text-xs text-dvrpc-gray-3">
              <p>
                Batch (global scope): return one row with a{" "}
                <code className="font-mono">value</code> column.
              </p>
              <p>
                Batch scoped: return rows with{" "}
                <code className="font-mono">geoid</code> and{" "}
                <code className="font-mono">value</code> columns (optional{" "}
                <code className="font-mono">moe</code>).
              </p>
              <p>
                Per geography: use{" "}
                <code className="font-mono">:geoid</code> in the query and
                return one row with a{" "}
                <code className="font-mono">value</code> column.
              </p>
            </div>
          </div>

          {form.run_mode === "per_geography" &&
            (form.scope_level === "county" ||
              form.scope_level === "municipality") && (
              <GeographySelect
                geoLevel={form.scope_level as GeoLevel}
                geoid={testGeoid || undefined}
                setGeoid={setTestGeoid}
              />
            )}

          <div className="flex items-center gap-3">
            <Button
              handleClick={handleTest}
              type="secondary"
              disabled={isTestPending}
            >
              {isTestPending && <Loader2 className="animate-spin" size={16} />}
              Test Query
            </Button>
            {testData && (
              <span className="text-sm text-green-600">
                Returned {testData.count} value
                {testData.count === 1 ? "" : "s"}
                {testData.truncated ? " (preview truncated)" : ""}
              </span>
            )}
          </div>

          {testStatus === "error" && testError && (
            <div className="rounded bg-red-50 p-3 text-sm text-red-700">
              {getPreviewErrorMessage(testError)}
            </div>
          )}

          {testData && (
            <div className="max-h-56 overflow-auto rounded border border-gray-200 bg-gray-50 p-3">
              <pre className="whitespace-pre-wrap break-words text-xs">
                {JSON.stringify(testData.values, null, 2)}
              </pre>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-between">
          <Button handleClick={onCancel} type="secondary">
            Cancel
          </Button>
          <Button handleClick={handleSaveClick} type="primary">
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}
