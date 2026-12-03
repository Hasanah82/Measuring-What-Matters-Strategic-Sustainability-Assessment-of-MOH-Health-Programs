"use client";

import { useState } from "react";
import { Confirm } from "./Confirm";
import { UnsavedList } from "./UnsavedList";
import { useAssessment, formatDateTime } from "./AssessmentProvider";

const ERROR_TEXT = {
  full: "Not saved: this browser's storage is full.",
  unavailable: "Not saved: this browser is not allowing the app to save.",
  invalid: "Not saved: some of the information could not be checked.",
} as const;

const box = "rounded-md border p-4 text-sm";

/** The "Saved" note, and clear warnings about saving and other tabs. */
export function SaveStatus() {
  const { store, snap } = useAssessment();
  const [confirmReload, setConfirmReload] = useState(false);

  if (snap.status === "conflict") {
    const unsaved = store.unsavedChanges();
    const reload = () => {
      store.discardUnsaved();
      window.location.reload();
    };
    return (
      <div role="alert" className={`${box} border-red-300 bg-red-50 text-red-900`}>
        <p className="font-semibold">The saved assessment was changed somewhere else (another tab or window).</p>
        <p className="mt-1">
          To avoid overwriting that work, this tab has stopped saving.
          {unsaved.length > 0
            ? " The changes below were typed here but are not saved. They may include typing from just before the change was noticed. Copy anything you need before reloading."
            : " Reload this page to see the latest saved version."}
        </p>
        {unsaved.length > 0 && <UnsavedList items={unsaved} />}
        <button
          type="button"
          onClick={() => (unsaved.length > 0 ? setConfirmReload(true) : reload())}
          className="mt-3 rounded-md bg-red-800 px-3 py-1.5 font-medium text-white hover:bg-red-900"
        >
          Reload this page
        </button>
        {confirmReload && (
          <Confirm
            title="Discard your unsaved changes and reload?"
            confirmLabel="Yes, discard and reload"
            onConfirm={reload}
            onCancel={() => setConfirmReload(false)}
          >
            The unsaved changes listed above will be lost. The page will show the latest saved version.
          </Confirm>
        )}
      </div>
    );
  }

  const notes: React.ReactNode[] = [];

  if (snap.access === "waiting" && snap.status !== "loading" && snap.status !== "unavailable") {
    notes.push(
      <div key="ro" role="status" className={`${box} border-sky-300 bg-sky-50 text-sky-950`}>
        <p className="font-semibold">This assessment is open for editing in another tab or window.</p>
        <p className="mt-1">
          You can view it here, but not change it. This tab will become editable automatically when the
          other one is closed.
        </p>
      </div>,
    );
  }
  if (snap.access === "unsupported" && snap.status !== "loading" && snap.status !== "unavailable") {
    notes.push(
      <div key="un" role="alert" className={`${box} border-amber-300 bg-amber-50 text-amber-950`}>
        <p className="font-semibold">
          This browser cannot safely edit assessments. Please update to a current version of Chrome, Edge,
          Firefox or Safari.
        </p>
        <p className="mt-1">You can view a saved assessment here, but not change, start or delete one.</p>
      </div>,
    );
  }
  if (!snap.writable && snap.status === "ready" && snap.save.kind !== "error") {
    notes.push(
      <p key="nw" role="alert" className={`${box} border-amber-300 bg-amber-50 text-amber-950`}>
        This browser is not accepting new saves at the moment (its storage may be full or blocked). You can
        view the saved assessment, but changes may not be saved.
      </p>,
    );
  }

  if (snap.status === "ready" && snap.save.kind === "error") {
    const unsaved = store.unsavedChanges();
    notes.push(
      <div key="err" role="alert" className={`${box} border-red-300 bg-red-50 text-red-900`}>
        <span className="font-semibold">{ERROR_TEXT[snap.save.reason]}</span> Your latest changes are still on
        screen, but will be lost if you close or reload this page.{" "}
        <button type="button" onClick={() => store.flush()} className="font-medium underline">
          Try again
        </button>
        {unsaved.length > 0 && <UnsavedList items={unsaved} />}
      </div>,
    );
  } else if (snap.status === "ready" && snap.access === "editing") {
    notes.push(
      <p key="ok" role="status" aria-live="polite" className="text-right text-sm text-slate-600">
        {snap.save.kind === "pending" && "Saving…"}
        {snap.save.kind === "saved" && `Saved in this browser at ${formatDateTime(snap.save.at)}`}
      </p>,
    );
  }

  return notes.length ? <div className="space-y-2">{notes}</div> : null;
}
