"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActionResult } from "@/lib/store";
import { formatDateTime, useAssessment } from "./AssessmentProvider";
import { Confirm } from "./Confirm";

const button = "inline-block rounded-md px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";
const primary = `${button} bg-teal-800 text-white hover:bg-teal-900`;
const secondary = `${button} border border-slate-300 bg-white text-slate-800 hover:bg-slate-100`;

/** What the user saw when they opened an "Are you sure?" box. */
type Pending = { kind: "new" | "reset" | "demo"; token: string | null; changeCount: number };

const FAILED: Record<Exclude<ActionResult, { ok: true }>["reason"], string> = {
  changed:
    "The saved assessment was changed in another tab or window, so nothing was replaced or deleted. Please check what is shown now.",
  full: "This could not be done because this browser's storage is full. Nothing was changed.",
  unavailable: "This could not be done because this browser is not allowing the app to save. Nothing was changed.",
  "not-allowed": "This tab cannot change the assessment. Nothing was changed.",
};

export function HomeView() {
  const { store, snap, canEdit } = useAssessment();
  const router = useRouter();
  const [pending, setPending] = useState<Pending | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // A box opened before another tab changed the saved data is out of date: close it.
  const open = pending && pending.changeCount === snap.changeCount && canEdit ? pending : null;
  const staleBox = pending !== null && open === null;

  function ask(kind: Pending["kind"]) {
    setMessage(null);
    setPending({ kind, token: store.currentToken(), changeCount: snap.changeCount });
  }

  function run(action: Pending["kind"], token: string | null) {
    setPending(null);
    const result =
      action === "new" ? store.startNew(token) : action === "demo" ? store.loadDemo(token) : store.reset(token);
    if (!result.ok) {
      setMessage(
        result.reason === "changed" && store.getSnapshot().status === "conflict"
          ? "The saved assessment was changed in another tab or window, so nothing was replaced or deleted. Your unsaved changes in this tab have been kept: see the message at the top of the page."
          : FAILED[result.reason],
      );
    }
    else if (action === "new" || action === "demo") router.push("/profile");
  }

  const name = snap.record?.profile.programmeName.trim();
  const unsavedNote = store.hasUnsavedChanges()
    ? " This tab also has unsaved changes, which will be lost."
    : "";

  return (
    <section>
      <h1 className="text-2xl font-semibold text-slate-900">Home</h1>
      <p className="mt-2 text-slate-700">
        A guided sustainability assessment for the assessment team, in four steps: programme profile,
        assessment, summary and decision.
      </p>

      <aside aria-labelledby="before-you-start" className="mt-6 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <h2 id="before-you-start" className="font-semibold">Before you start</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li><strong>Do not enter patient-level, personal or confidential information.</strong> Use roles, not names.</li>
          <li>Your work is saved only in this browser, on this computer. It is not sent to any server.</li>
          <li>
            Browser storage is <strong>not encrypted</strong>. Anyone who uses this browser profile on this
            computer can open the saved assessment.
          </li>
          <li>Clearing your browser data deletes the saved assessment.</li>
          <li>Work on an assessment in one browser tab at a time. Other tabs open it read-only.</li>
        </ul>
      </aside>

      <div className="mt-6">
        {(snap.status === "loading" || snap.access === "checking") && snap.status !== "unavailable" && (
          <p className="text-slate-600">Loading…</p>
        )}

        {snap.status === "unavailable" && (
          <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-semibold">This browser is not allowing the app to open or save your work.</p>
            <p className="mt-1">
              This can happen in a private or incognito window, or when the browser blocks site data. Nothing
              can be saved until this is changed.
            </p>
          </div>
        )}

        {snap.status === "empty" && snap.access !== "checking" && (
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <p className="text-slate-700">There is no saved assessment in this browser.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => run("new", store.currentToken())}
                className={primary}
              >
                Start new assessment
              </button>
              {canEdit && (
                <button type="button" onClick={() => run("demo", store.currentToken())} className={secondary}>
                  Load PeKa Sihat demo
                </button>
              )}
            </div>
            <p className="mt-2 text-sm text-slate-600">
              The demo is a complete, made-up example for training and demonstrations.
            </p>
          </div>
        )}

        {(snap.status === "ready" || snap.status === "conflict") && snap.record && snap.access !== "checking" && (
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-600">Saved assessment</h2>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {name || <span className="italic text-slate-500">Programme name not entered yet</span>}
              {snap.record.isDemo && (
                <span className="ml-2 rounded bg-violet-100 px-2 py-0.5 align-middle text-xs font-semibold text-violet-900">
                  Demo (made-up)
                </span>
              )}
            </p>
            {snap.record.lastSavedAt && (
              <p className="text-sm text-slate-600">Last saved {formatDateTime(snap.record.lastSavedAt)}</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/profile" className={primary}>{canEdit ? "Resume" : "View"}</Link>
              {canEdit && snap.status === "ready" && (
                <>
                  <button type="button" onClick={() => ask("new")} className={secondary}>
                    Start new assessment
                  </button>
                  <button type="button" onClick={() => ask("reset")} className={secondary}>
                    Reset
                  </button>
                  <button type="button" onClick={() => ask("demo")} className={secondary}>
                    Load PeKa Sihat demo
                  </button>
                </>
              )}
            </div>
            {open?.kind === "new" && (
              <Confirm
                title="Start a new assessment?"
                confirmLabel="Yes, start new"
                onConfirm={() => run("new", open.token)}
                onCancel={() => setPending(null)}
              >
                This replaces the saved assessment{name ? ` for ${name}` : ""}, last saved{" "}
                {formatDateTime(snap.record.lastSavedAt ?? snap.record.createdAt)}, with an empty one. The saved
                assessment will be deleted from this browser and cannot be recovered.{unsavedNote}
              </Confirm>
            )}
            {open?.kind === "demo" && (
              <Confirm
                title="Load the PeKa Sihat demo?"
                confirmLabel="Yes, load the demo"
                onConfirm={() => run("demo", open.token)}
                onCancel={() => setPending(null)}
              >
                This replaces the saved assessment{name ? ` for ${name}` : ""}, last saved{" "}
                {formatDateTime(snap.record.lastSavedAt ?? snap.record.createdAt)}, with the made-up PeKa Sihat demo. The
                saved assessment will be deleted from this browser and cannot be recovered.{unsavedNote}
              </Confirm>
            )}
            {open?.kind === "reset" && (
              <Confirm
                title="Delete the saved assessment?"
                confirmLabel="Yes, delete it"
                onConfirm={() => run("reset", open.token)}
                onCancel={() => setPending(null)}
              >
                This deletes the saved assessment{name ? ` for ${name}` : ""}, last saved{" "}
                {formatDateTime(snap.record.lastSavedAt ?? snap.record.createdAt)}, from this browser. It cannot be
                recovered.{unsavedNote}
              </Confirm>
            )}
          </div>
        )}

        {(snap.status === "damaged" || snap.status === "unsupported") && snap.access !== "checking" && (
          <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            {snap.status === "damaged" ? (
              <p className="font-semibold">The saved assessment in this browser cannot be read. It may be damaged.</p>
            ) : (
              <p className="font-semibold">
                The saved assessment uses a format this version of the app cannot open (record format{" "}
                {snap.unsupportedVersion}). It may have been saved by a different version of the app.
              </p>
            )}
            <p className="mt-1">It has not been changed or deleted.</p>
            {canEdit && (
              <button type="button" onClick={() => ask("reset")} className={`${secondary} mt-3`}>
                Delete the saved data
              </button>
            )}
            {open?.kind === "reset" && (
              <Confirm
                title="Delete the saved data?"
                confirmLabel="Yes, delete it"
                onConfirm={() => run("reset", open.token)}
                onCancel={() => setPending(null)}
              >
                The saved data will be deleted from this browser and cannot be recovered. You can then start a
                new assessment.
              </Confirm>
            )}
          </div>
        )}

        {staleBox && (
          <p role="alert" className="mt-3 text-sm font-medium text-red-800">
            The saved assessment changed while you were deciding, so that question was closed. Nothing was
            replaced or deleted. Please check what is shown now.
          </p>
        )}
        {message && (
          <p role="alert" className="mt-3 text-sm font-medium text-red-800">{message}</p>
        )}
      </div>
    </section>
  );
}
