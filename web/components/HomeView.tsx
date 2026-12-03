"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatDateTime, useAssessment } from "./AssessmentProvider";
import { Confirm } from "./Confirm";

const button =
  "inline-block rounded-md px-4 py-2 text-sm font-medium";
const primary = `${button} bg-teal-800 text-white hover:bg-teal-900`;
const secondary = `${button} border border-slate-300 bg-white text-slate-800 hover:bg-slate-100`;

export function HomeView() {
  const { store, snap } = useAssessment();
  const router = useRouter();
  const [confirming, setConfirming] = useState<null | "new" | "reset">(null);
  const [actionError, setActionError] = useState<string | null>(null);

  function startNew() {
    setConfirming(null);
    const result = store.startNew();
    if (result.ok) router.push("/profile");
    else setActionError("A new assessment could not be started because this browser is not allowing the app to save.");
  }

  function reset() {
    setConfirming(null);
    if (!store.reset()) setActionError("The saved assessment could not be deleted. Nothing has been changed.");
  }

  const name = snap.record?.profile.programmeName.trim();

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
          <li><strong>Do not enter patient-level, personal or confidential information.</strong></li>
          <li>Your work is saved only in this browser, on this computer. It is not sent to any server.</li>
          <li>
            Browser storage is <strong>not encrypted</strong>. Anyone who uses this browser profile on this
            computer can open the saved assessment.
          </li>
          <li>Clearing your browser data deletes the saved assessment.</li>
          <li>Work on an assessment in one browser tab at a time.</li>
        </ul>
      </aside>

      <div className="mt-6">
        {snap.status === "loading" && <p className="text-slate-600">Loading…</p>}

        {snap.status === "unavailable" && (
          <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            <p className="font-semibold">This browser is not allowing the app to save your work.</p>
            <p className="mt-1">
              This can happen in a private or incognito window, or when the browser blocks site data. Nothing
              can be saved until this is changed.
            </p>
          </div>
        )}

        {snap.status === "empty" && (
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <p className="text-slate-700">There is no saved assessment in this browser.</p>
            <button type="button" onClick={startNew} className={`${primary} mt-3`}>
              Start new assessment
            </button>
          </div>
        )}

        {(snap.status === "ready" || snap.status === "conflict") && snap.record && (
          <div className="rounded-md border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-medium text-slate-600">Saved assessment</h2>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {name || <span className="italic text-slate-500">Programme name not entered yet</span>}
            </p>
            {snap.record.lastSavedAt && (
              <p className="text-sm text-slate-600">Last saved {formatDateTime(snap.record.lastSavedAt)}</p>
            )}
            {snap.status === "ready" && (
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/profile" className={primary}>Resume</Link>
                <button type="button" onClick={() => setConfirming("new")} className={secondary}>
                  Start new assessment
                </button>
                <button type="button" onClick={() => setConfirming("reset")} className={secondary}>
                  Reset
                </button>
              </div>
            )}
            {confirming === "new" && (
              <Confirm
                title="Start a new assessment?"
                confirmLabel="Yes, start new"
                onConfirm={startNew}
                onCancel={() => setConfirming(null)}
              >
                This replaces the saved assessment{name ? ` for ${name}` : ""} with an empty one. The saved
                assessment will be deleted from this browser and cannot be recovered.
              </Confirm>
            )}
            {confirming === "reset" && (
              <Confirm
                title="Delete the saved assessment?"
                confirmLabel="Yes, delete it"
                onConfirm={reset}
                onCancel={() => setConfirming(null)}
              >
                This deletes the saved assessment{name ? ` for ${name}` : ""} from this browser. It cannot be
                recovered.
              </Confirm>
            )}
          </div>
        )}

        {(snap.status === "damaged" || snap.status === "unsupported") && (
          <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900">
            {snap.status === "damaged" ? (
              <p className="font-semibold">The saved assessment in this browser cannot be read. It may be damaged.</p>
            ) : (
              <p className="font-semibold">
                The saved assessment was made by a newer version of this app, which this version cannot open
                safely.
              </p>
            )}
            <p className="mt-1">It has not been changed or deleted.</p>
            <button type="button" onClick={() => setConfirming("reset")} className={`${secondary} mt-3`}>
              Delete the saved data
            </button>
            {confirming === "reset" && (
              <Confirm
                title="Delete the saved data?"
                confirmLabel="Yes, delete it"
                onConfirm={reset}
                onCancel={() => setConfirming(null)}
              >
                The saved data will be deleted from this browser and cannot be recovered. You can then start a
                new assessment.
              </Confirm>
            )}
          </div>
        )}

        {actionError && (
          <p role="alert" className="mt-3 text-sm font-medium text-red-800">{actionError}</p>
        )}
      </div>
    </section>
  );
}
