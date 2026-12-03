"use client";

import { useAssessment, formatDateTime } from "./AssessmentProvider";

const ERROR_TEXT = {
  full: "Not saved: this browser's storage is full.",
  unavailable: "Not saved: this browser is not allowing the app to save.",
  invalid: "Not saved: some of the information could not be checked.",
} as const;

/** The small "Saved" note, and a clear warning when saving fails. */
export function SaveStatus() {
  const { store, snap } = useAssessment();

  if (snap.status === "conflict") {
    return (
      <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">
        <p className="font-semibold">This assessment was changed in another tab or window.</p>
        <p className="mt-1">
          To avoid overwriting that work, this tab has stopped saving. Anything typed here since then has
          not been saved. Reload this page to see the latest saved version.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-3 rounded-md bg-red-800 px-3 py-1.5 font-medium text-white hover:bg-red-900"
        >
          Reload this page
        </button>
      </div>
    );
  }

  if (snap.status !== "ready") return null;
  const s = snap.save;

  if (s.kind === "error") {
    return (
      <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
        <span className="font-semibold">{ERROR_TEXT[s.reason]}</span> Your latest changes are still on
        screen.{" "}
        <button type="button" onClick={() => store.flush()} className="font-medium underline">
          Try again
        </button>
      </div>
    );
  }

  return (
    <p role="status" aria-live="polite" className="text-right text-sm text-slate-600">
      {s.kind === "pending" && "Saving…"}
      {s.kind === "saved" && `Saved in this browser at ${formatDateTime(s.at)}`}
    </p>
  );
}
