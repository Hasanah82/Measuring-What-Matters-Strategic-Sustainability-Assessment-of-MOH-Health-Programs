"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LONG_TEXT_MAX, SHORT_TEXT_MAX, newId, type Assessment } from "@/lib/assessment";
import {
  DECISION_OPTIONS,
  MAX_NEXT_STEPS,
  MAX_RECOMMENDATIONS,
  PROPOSED_NOTE,
  evidenceGapReminder,
  newNextStep,
  type DecisionOptionId,
} from "@/lib/decision";
import { useAssessment } from "./AssessmentProvider";
import { Confirm } from "./Confirm";

/**
 * Step 4: Decision and recommendations (TICKETS.md Ticket 8).
 * The proposed option is the assessment team's professional judgement:
 * nothing is pre-selected, suggested or filled in from the findings, and
 * clearing or changing the option never deletes the other text.
 */

const input =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 " +
  "focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-teal-700 disabled:bg-slate-100";
const smallButton = "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100";
const addButton =
  "rounded-md bg-teal-800 px-4 py-2 text-sm font-medium text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50";
const navLink = "rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100";

type Removing = { kind: "recommendation"; index: number } | { kind: "step"; id: string };

export function DecisionPage() {
  const { store, snap, canEdit } = useAssessment();
  const record = snap.status === "ready" || snap.status === "conflict" ? snap.record : null;
  const locked = !record || snap.status !== "ready" || !canEdit;
  const [removing, setRemoving] = useState<Removing | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);

  // Editing permission lost: close any pending Remove question.
  if (locked && removing) setRemoving(null);

  useEffect(() => {
    if (focusId) document.getElementById(focusId)?.focus();
  }, [focusId]);

  const edit = (change: (a: Assessment) => void) => store.update(change);

  function remove() {
    if (!removing || locked) return;
    const r = removing;
    edit((a) => {
      if (r.kind === "recommendation") a.decision.recommendations.splice(r.index, 1);
      else a.decision.nextSteps = a.decision.nextSteps.filter((s) => s.id !== r.id);
    });
    setRemoving(null);
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold text-slate-900">Step 4: Decision and recommendations</h1>

      {snap.status === "loading" || snap.access === "checking" ? (
        <p className="mt-4 text-slate-600">Loading…</p>
      ) : !record ? (
        <p className="mt-4 rounded-md border border-slate-200 bg-white p-4 text-slate-700">
          There is no assessment open.{" "}
          <Link href="/" className="font-medium text-teal-800 underline">Go to Home</Link> to start or resume one.
        </p>
      ) : (
        <div className="mt-4 space-y-6">
          <div role="note" className="rounded-md border border-slate-300 bg-white p-4 text-sm text-slate-800">
            <p className="font-semibold">{PROPOSED_NOTE}</p>
            <p className="mt-1">
              The proposed option is the assessment team&apos;s professional judgement. Consider the assessment findings
              alongside wider policy priorities, resource constraints, stakeholder considerations and other relevant
              evidence. Evidence gaps and unanswered questions do not decide or rule out any option.
            </p>
          </div>

          <EvidenceGaps record={record} />

          <fieldset disabled={locked} className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
            <legend className="px-1 text-lg font-semibold text-slate-900">Proposed option</legend>
            <p className="text-xs text-slate-500">
              Working descriptions for this toolkit, not official MOH definitions or decision criteria.
            </p>
            <div className="mt-3 grid gap-2">
              {DECISION_OPTIONS.map((o) => (
                <label
                  key={o.id}
                  className="flex cursor-pointer items-start gap-3 rounded-md border border-slate-200 p-3 text-sm has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50"
                >
                  <input
                    id={`decision-option-${o.id}`}
                    type="radio"
                    name="decision-option"
                    value={o.id}
                    checked={record.decision.option === o.id}
                    onChange={() => edit((a) => void (a.decision.option = o.id as DecisionOptionId))}
                    className="mt-0.5 accent-teal-700"
                  />
                  <span>
                    <span className="font-semibold text-slate-900">{o.label}</span>
                    <span className="block text-slate-700">{o.description}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-2 text-sm">
              {record.decision.option === null ? (
                <span className="text-slate-600">No option chosen yet.</span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    edit((a) => void (a.decision.option = null));
                    // The Clear choice button disappears: return keyboard focus to the options.
                    setFocusId(null);
                    setTimeout(() => setFocusId("decision-option-continue"), 0);
                  }}
                  className="font-medium text-teal-800 underline"
                >
                  Clear choice
                </button>
              )}
              <span className="ml-2 text-slate-500">
                Clearing or changing the option keeps the justification, recommendations and next steps.
              </span>
            </div>
          </fieldset>

          <fieldset disabled={locked} className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
            <legend className="px-1 text-lg font-semibold text-slate-900">Justification</legend>
            <label htmlFor="decision-justification" className="sr-only">Justification</label>
            <p id="decision-justification-hint" className="text-sm text-slate-600">
              Explain the rationale for the proposed option: the relevant findings, any evidence limitations, and wider
              considerations such as policy priorities, resources and stakeholders.
            </p>
            <textarea
              id="decision-justification"
              rows={5}
              maxLength={LONG_TEXT_MAX}
              aria-describedby="decision-justification-hint"
              value={record.decision.justification}
              onChange={(e) => {
                const v = e.target.value;
                edit((a) => void (a.decision.justification = v));
              }}
              className={input}
            />
          </fieldset>

          <section aria-labelledby="recommendations" className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
            <h2 id="recommendations" className="text-lg font-semibold text-slate-900">Recommendations</h2>
            {record.decision.recommendations.length === 0 && (
              <p className="mt-2 text-sm text-slate-600">No recommendations added yet.</p>
            )}
            <ol className="mt-2 space-y-3">
              {record.decision.recommendations.map((text, i) => (
                <li key={i}>
                  <fieldset disabled={locked}>
                    <label htmlFor={`rec-${i}`} className="block text-sm font-medium text-slate-800">
                      Recommendation {i + 1}
                    </label>
                    <textarea
                      id={`rec-${i}`}
                      rows={2}
                      maxLength={LONG_TEXT_MAX}
                      value={text}
                      onChange={(e) => {
                        const v = e.target.value;
                        edit((a) => void (a.decision.recommendations[i] = v));
                      }}
                      className={input}
                    />
                  </fieldset>
                  {!locked && (
                    <button
                      type="button"
                      aria-label={`Remove recommendation ${i + 1}`}
                      onClick={() => setRemoving({ kind: "recommendation", index: i })}
                      className={`${smallButton} mt-2`}
                    >
                      Remove
                    </button>
                  )}
                  {removing?.kind === "recommendation" && removing.index === i && (
                    <Confirm title={`Remove recommendation ${i + 1}?`} confirmLabel="Yes, remove it" onConfirm={remove} onCancel={() => setRemoving(null)}>
                      This removes the recommendation and its text.
                    </Confirm>
                  )}
                </li>
              ))}
            </ol>
            {!locked && (
              <button
                type="button"
                disabled={record.decision.recommendations.length >= MAX_RECOMMENDATIONS}
                onClick={() => {
                  const i = record.decision.recommendations.length;
                  edit((a) => void a.decision.recommendations.push(""));
                  setFocusId(`rec-${i}`);
                }}
                className={`${addButton} mt-3`}
              >
                Add recommendation
              </button>
            )}
          </section>

          <section aria-labelledby="next-steps" className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
            <h2 id="next-steps" className="text-lg font-semibold text-slate-900">Next steps</h2>
            <p className="mt-1 text-sm text-slate-600">
              A simple list for the report. Use roles or designations, not personal names.
            </p>
            {record.decision.nextSteps.length === 0 && <p className="mt-2 text-sm text-slate-600">No next steps added yet.</p>}
            <ol className="mt-2 space-y-3">
              {record.decision.nextSteps.map((step, i) => {
                const id = (k: string) => `step-${step.id}-${k}`;
                const set = (k: "action" | "responsible" | "timeframe") => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                  const v = e.target.value;
                  edit((a) => {
                    const s = a.decision.nextSteps.find((x) => x.id === step.id);
                    if (s) s[k] = v;
                  });
                };
                return (
                  <li key={step.id}>
                    <fieldset disabled={locked} className="rounded-md border border-slate-200 p-3 sm:p-4">
                      <legend className="px-1 text-sm font-semibold text-slate-800">Next step {i + 1}</legend>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label htmlFor={id("action")} className="block text-sm font-medium text-slate-800">Action</label>
                          <textarea id={id("action")} rows={2} maxLength={LONG_TEXT_MAX} value={step.action} onChange={set("action")} className={input} />
                        </div>
                        <div>
                          <label htmlFor={id("responsible")} className="block text-sm font-medium text-slate-800">
                            Responsible (role or designation)
                          </label>
                          <input id={id("responsible")} type="text" maxLength={SHORT_TEXT_MAX} value={step.responsible} onChange={set("responsible")} className={input} />
                        </div>
                        <div>
                          <label htmlFor={id("timeframe")} className="block text-sm font-medium text-slate-800">Timeframe</label>
                          <input id={id("timeframe")} type="text" maxLength={SHORT_TEXT_MAX} value={step.timeframe} onChange={set("timeframe")} className={input} />
                        </div>
                      </div>
                    </fieldset>
                    {!locked && (
                      <button
                        type="button"
                        aria-label={`Remove next step ${i + 1}`}
                        onClick={() => setRemoving({ kind: "step", id: step.id })}
                        className={`${smallButton} mt-2`}
                      >
                        Remove
                      </button>
                    )}
                    {removing?.kind === "step" && removing.id === step.id && (
                      <Confirm title={`Remove next step ${i + 1}?`} confirmLabel="Yes, remove it" onConfirm={remove} onCancel={() => setRemoving(null)}>
                        This removes the next step and everything entered for it.
                      </Confirm>
                    )}
                  </li>
                );
              })}
            </ol>
            {!locked && (
              <button
                type="button"
                disabled={record.decision.nextSteps.length >= MAX_NEXT_STEPS}
                onClick={() => {
                  const sid = newId();
                  edit((a) => void a.decision.nextSteps.push(newNextStep(sid)));
                  setFocusId(`step-${sid}-action`);
                }}
                className={`${addButton} mt-3`}
              >
                Add next step
              </button>
            )}
          </section>
        </div>
      )}

      <nav aria-label="Previous and next" className="mt-8 flex flex-wrap justify-between gap-2">
        <Link href="/summary" className={navLink}>← Previous: Summary</Link>
        <Link href="/report" className={navLink}>Next: Report →</Link>
      </nav>
    </section>
  );
}

/** Evidence gaps per domain, for reference only. No strengths or concerns counts, no totals. */
function EvidenceGaps({ record }: { record: Assessment }) {
  const rows = evidenceGapReminder(record);
  return (
    <section aria-labelledby="evidence-gaps-reminder" className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
      <h2 id="evidence-gaps-reminder" className="text-lg font-semibold text-slate-900">Evidence gaps, for reference</h2>
      <p className="mt-1 text-sm text-slate-600">
        A reminder only. An evidence gap is a finding, not a sign of poor performance. See the full{" "}
        <Link href="/summary" className="font-medium text-teal-800 underline">Assessment Summary</Link>.
      </p>
      <ul className="mt-3 space-y-2 text-sm text-slate-700">
        {rows.map((r) => (
          <li key={r.domain}>
            <span className="font-medium text-slate-900">
              Domain {r.domain}: {r.name}
            </span>
            <span className="block">
              Number of questions answered &quot;Insufficient evidence&quot;: {r.insufficientEvidenceQuestions} · Number of
              indicators marked &quot;No data&quot;: {r.noDataIndicators}
              {r.unansweredQuestions > 0 && <> · Number of questions not yet answered: {r.unansweredQuestions}</>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
