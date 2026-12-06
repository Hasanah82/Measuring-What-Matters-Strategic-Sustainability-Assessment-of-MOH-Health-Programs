"use client";

import { useRef, useState } from "react";
import { newId } from "@/lib/assessment";
import { CSV_MAX_BYTES, readIndicatorCsv, type CsvImportResult } from "@/lib/csvImport";
import { useAssessment } from "./AssessmentProvider";
import { Confirm } from "./Confirm";

type Found = Extract<CsvImportResult, { ok: true }>;
type State =
  | null
  | { kind: "error"; message: string }
  | { kind: "preview"; found: Found; token: string | null; fileName: string }
  | { kind: "done"; count: number };

const CANCELLED =
  "The indicator list changed, or this tab can no longer edit, after the file was checked, so the import was cancelled. Nothing was replaced. Please choose the file again if you still want to import it.";

/**
 * "Import indicators from CSV" (TICKETS.md, Ticket 4). The file is read
 * in this browser only and never uploaded. Only the indicator list is
 * replaced, and only after the user confirms.
 */
export function CsvImport({ locked }: { locked: boolean }) {
  const { store } = useAssessment();
  const fileInput = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>(null);

  // Safeguard: if the list changed or editing permission was lost after the
  // question appeared, the question is cancelled.
  if (state?.kind === "preview" && (locked || store.indicatorsToken() !== state.token)) {
    setState({ kind: "error", message: CANCELLED });
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so the same file can be chosen again
    if (!file) return;
    if (file.size > CSV_MAX_BYTES) {
      setState({ kind: "error", message: `This file is too large (${Math.ceil(file.size / 1024)} KB). The limit is 1 MB.` });
      return;
    }
    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
      setState({ kind: "error", message: "The browser could not read this file. Please check the file and try again." });
      return;
    }
    const result = readIndicatorCsv(bytes, newId);
    setState(
      result.ok
        ? { kind: "preview", found: result, token: store.indicatorsToken(), fileName: file.name }
        : { kind: "error", message: result.message },
    );
  }

  function confirmImport() {
    if (state?.kind !== "preview") return;
    const r = store.replaceIndicators(state.found.indicators, state.token);
    if (r.ok) setState({ kind: "done", count: state.found.kept });
    else if (r.reason === "invalid")
      setState({ kind: "error", message: "The imported indicators could not be checked, so nothing was replaced." });
    else setState({ kind: "error", message: CANCELLED });
  }

  if (locked) return null;
  const current = store.getSnapshot().record?.indicators.length ?? 0;

  return (
    <>
      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        className="rounded-md border border-teal-800 bg-white px-4 py-2 text-sm font-medium text-teal-900 hover:bg-teal-50"
      >
        Import indicators from CSV
      </button>
      <input
        ref={fileInput}
        type="file"
        accept=".csv,text/csv"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={onFile}
      />

      {state?.kind === "preview" && (
        <div className="basis-full">
          <Confirm
            title={`Import ${state.found.kept} PeKa Sihat ${state.found.kept === 1 ? "indicator" : "indicators"}?`}
            confirmLabel="Yes, replace and import"
            onConfirm={confirmImport}
            onCancel={() => setState(null)}
          >
            <p>
              <strong>{state.found.kept}</strong> PeKa Sihat {state.found.kept === 1 ? "indicator was" : "indicators were"} found
              in {state.fileName}. <strong>{state.found.leftOut}</strong> {state.found.leftOut === 1 ? "row" : "rows"} for
              other levels (for example Syarikat, SPM, HSOP or SPIKPA) {state.found.leftOut === 1 ? "was" : "were"} left out.
            </p>
            <p className="mt-2">
              {current > 0 ? (
                <>
                  Importing will <strong>replace all {current} current {current === 1 ? "indicator" : "indicators"}</strong>,
                  including anything entered by hand and their remarks, sustainability domains, key indicator choices and
                  &quot;Target met?&quot; answers. <strong>This cannot be undone.</strong>
                </>
              ) : (
                <>There are no current indicators to replace.</>
              )}{" "}
              The programme profile, expenditure and outcome evidence will not change.
            </p>
            <p className="mt-2">
              Sustainability domains are suggested from the GMEC dimension as a starting point only. The assessment team
              decides. &quot;Target met?&quot; and the other team fields start empty.
            </p>
          </Confirm>
        </div>
      )}
      {state?.kind === "error" && (
        <div role="alert" className="basis-full rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          <p className="font-semibold">The file was not imported.</p>
          <p className="mt-1">{state.message}</p>
          <p className="mt-1">Your current data has not been changed.</p>
        </div>
      )}
      {state?.kind === "done" && (
        <p role="status" className="basis-full text-sm font-medium text-teal-900">
          {state.count} {state.count === 1 ? "indicator" : "indicators"} imported. Please check each suggested sustainability
          domain.
        </p>
      )}
    </>
  );
}
