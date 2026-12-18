"use client";

import { useState } from "react";
import VariableEditor from "./VariableEditor";
import ComputedVariableEditor from "./ComputedVariableEditor";

type VariablesTab = "variables" | "computed";

export default function VariablesSection() {
  const [tab, setTab] = useState<VariablesTab>("variables");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex gap-1 border-b border-dvrpc-gray-6 px-4 pt-3">
        <button
          type="button"
          onClick={() => setTab("variables")}
          className={`rounded-t-md px-4 py-2 text-sm font-medium ${
            tab === "variables"
              ? "border-b-2 border-dvrpc-blue-3 text-dvrpc-blue-3"
              : "text-dvrpc-gray-2 hover:text-dvrpc-gray-1"
          }`}
        >
          Variables
        </button>
        <button
          type="button"
          onClick={() => setTab("computed")}
          className={`rounded-t-md px-4 py-2 text-sm font-medium ${
            tab === "computed"
              ? "border-b-2 border-dvrpc-blue-3 text-dvrpc-blue-3"
              : "text-dvrpc-gray-2 hover:text-dvrpc-gray-1"
          }`}
        >
          Computed Variables
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        {tab === "variables" ? <VariableEditor /> : <ComputedVariableEditor />}
      </div>
    </div>
  );
}
