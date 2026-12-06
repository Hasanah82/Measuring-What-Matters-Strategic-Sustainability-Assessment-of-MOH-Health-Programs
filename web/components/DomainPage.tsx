"use client";

import Link from "next/link";
import { useState } from "react";
import { LONG_TEXT_MAX, type Assessment, type Indicator } from "@/lib/assessment";
import { answeredCount, linkedIndicatorsKeyFirst } from "@/lib/domainProgress";
import { DOMAINS, RESPONSE_OPTIONS, type ResponseId } from "@/lib/framework";
import { DOMAIN_NUMBERS, type DomainNumber } from "@/lib/steps";
import { useAssessment } from "./AssessmentProvider";

/**
 * One sustainability domain (BRIEF.md F3, F4; TICKETS.md Ticket 5).
 * Questions and response options come word for word from framework.ts.
 * Linked indicators are shown as a starting point only: they never
 * decide a response. Nothing here scores, totals or judges anything.
 */

const input =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 " +
  "focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-teal-700 disabled:bg-slate-100";
const navLink = "rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100";

const TARGET_MET_TEXT: Record<string, string> = { yes: "Yes", partly: "Partly", no: "No", no_data: "No data (evidence gap)" };

export function DomainPage({ n }: { n: DomainNumber }) {
  const { store, snap, canEdit } = useAssessment();
  const domain = DOMAINS.find((d) => d.number === n)!;
  const record = snap.status === "ready" || snap.status === "conflict" ? snap.record : null;
  const locked = !record || snap.status !== "ready" || !canEdit;

  const edit = (change: (a: Assessment) => void) => store.update(change);

  return (
    <section>
      <h1 className="text-2xl font-semibold text-slate-900">Step 2: Sustainability assessment</h1>
      <DomainNav current={n} record={record} />
      <h2 className="mt-6 text-xl font-semibold text-slate-900">
        Domain {n} of 5: {domain.name}
      </h2>

      {snap.status === "loading" || snap.access === "checking" ? (
        <p className="mt-4 text-slate-600">Loading…</p>
      ) : !record ? (
        <p className="mt-4 rounded-md border border-slate-200 bg-white p-4 text-slate-700">
          There is no assessment open.{" "}
          <Link href="/" className="font-medium text-teal-800 underline">Go to Home</Link> to start or resume one.
        </p>
      ) : (
        <div className="mt-4 space-y-6">
          <LinkedIndicators indicators={linkedIndicatorsKeyFirst(record, n)} />

          {domain.questions.map((q) => (
            <Question
              key={q.id}
              id={q.id}
              text={q.text}
              answer={record.domains[String(n)].answers[q.id]}
              locked={locked}
              onChange={(apply) =>
                edit((a) => {
                  apply(a.domains[String(n)].answers[q.id]);
                })
              }
            />
          ))}

          <fieldset disabled={locked} className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
            <legend className="px-1 font-semibold text-slate-900">Domain {n}: findings</legend>
            <div className="grid gap-4">
              <TextBox
                id={`d${n}-challenges`}
                label="Implementation challenges"
                value={record.domains[String(n)].challenges}
                onChange={(v) => edit((a) => void (a.domains[String(n)].challenges = v))}
              />
              <TextBox
                id={`d${n}-gaps`}
                label="Evidence gaps / missing information"
                hint="Missing evidence is a finding, not a sign of poor performance."
                value={record.domains[String(n)].evidenceGaps}
                onChange={(v) => edit((a) => void (a.domains[String(n)].evidenceGaps = v))}
              />
            </div>
          </fieldset>
        </div>
      )}

      <nav aria-label="Previous and next" className="mt-8 flex flex-wrap justify-between gap-2">
        <Link href={n === 1 ? "/profile" : `/assessment/${n - 1}`} className={navLink}>
          ← Previous: {n === 1 ? "Programme profile" : `Domain ${n - 1}`}
        </Link>
        <Link href={n === 5 ? "/summary" : `/assessment/${n + 1}`} className={navLink}>
          Next: {n === 5 ? "Summary" : `Domain ${n + 1}`} →
        </Link>
      </nav>
    </section>
  );
}

/** Domain 1–5 buttons, each with its own progress count (completion tracking only). */
function DomainNav({ current, record }: { current: DomainNumber; record: Assessment | null }) {
  return (
    <nav aria-label="Domains" className="mt-4">
      <ul className="flex flex-wrap gap-2 text-sm">
        {DOMAIN_NUMBERS.map((d) => {
          const progress = record ? answeredCount(record, d) : null;
          const here = d === current;
          return (
            <li key={d}>
              <Link
                href={`/assessment/${d}`}
                aria-current={here ? "page" : undefined}
                className={
                  "inline-block rounded-md border px-3 py-1.5 " +
                  (here
                    ? "border-teal-700 bg-teal-50 font-semibold text-teal-900"
                    : "border-slate-300 bg-white hover:bg-slate-100")
                }
              >
                Domain {d}
                {progress && (
                  <span className="font-normal text-slate-600">
                    {" "}
                    · {progress.answered} of {progress.questions} questions answered
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function LinkedIndicators({ indicators }: { indicators: Indicator[] }) {
  return (
    <section aria-labelledby="linked-indicators" className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
      <h3 id="linked-indicators" className="font-semibold text-slate-900">Indicators linked to this domain</h3>
      <p className="mt-1 text-sm text-slate-600">
        A starting point only. Use them with any other relevant evidence; they do not decide the answers. To change
        them, go to the{" "}
        <Link href="/profile" className="font-medium text-teal-800 underline">Programme profile</Link> step.
      </p>
      {indicators.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600">No indicators are linked to this domain yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {indicators.map((ind) => (
            <li key={ind.id} className="rounded-md border border-slate-200 p-3 text-sm">
              <p className="font-medium text-slate-900">
                {ind.code && <span className="mr-2 text-slate-600">{ind.code}</span>}
                <span className="whitespace-pre-wrap break-words">{ind.indicator || "(no indicator name)"}</span>
                {ind.keyIndicator === true && (
                  <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-xs font-semibold text-slate-800">Key indicator</span>
                )}
                {ind.domainSuggested && (
                  <span className="ml-2 rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-600">
                    Domain suggested, not yet reviewed
                  </span>
                )}
              </p>
              <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Type" value={ind.type ?? "Not yet chosen"} />
                <Field label="Target" value={ind.target} />
                <Field label="Achievement" value={ind.achievement} />
                <Field label="Period" value={ind.period} />
                <Field label="Source" value={ind.source} />
                <Field label="Target met?" value={ind.targetMet ? TARGET_MET_TEXT[ind.targetMet] : "Not yet chosen"} />
              </dl>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="inline text-slate-500">{label}: </dt>
      <dd className="inline whitespace-pre-wrap break-words text-slate-900">{value || "—"}</dd>
    </div>
  );
}

type Answer = Assessment["domains"][string]["answers"][string];

function Question({
  id,
  text,
  answer,
  locked,
  onChange,
}: {
  id: string;
  text: string;
  answer: Answer;
  locked: boolean;
  onChange: (apply: (a: Answer) => void) => void;
}) {
  const [remarksOpen, setRemarksOpen] = useState(answer.remarks !== "");
  const name = `q-${id}-response`;
  return (
    <fieldset disabled={locked} className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
      <legend className="px-1 font-semibold text-slate-900">
        Question {id}: {text}
      </legend>

      <fieldset className="mt-2">
        <legend className="text-sm font-medium text-slate-800">Response</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {RESPONSE_OPTIONS.map((o) => (
            <label
              key={o.id}
              className="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 p-2 text-sm has-[:checked]:border-teal-700 has-[:checked]:bg-teal-50"
            >
              <input
                type="radio"
                name={name}
                value={o.id}
                checked={answer.response === o.id}
                onChange={() => onChange((a) => void (a.response = o.id as ResponseId))}
                className="mt-0.5 accent-teal-700"
              />
              <span>
                {o.label}
                {o.id === "insufficient" && (
                  <span className="block text-xs text-slate-500">
                    An evidence gap is a finding, not a sign of poor performance.
                  </span>
                )}
              </span>
            </label>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-3 text-sm">
          <span className="text-slate-600">{answer.response === null ? "Not answered yet." : null}</span>
          {answer.response !== null && (
            <button
              type="button"
              onClick={() => onChange((a) => void (a.response = null))}
              className="font-medium text-teal-800 underline"
              aria-label={`Clear answer to question ${id}`}
            >
              Clear answer
            </button>
          )}
        </div>
      </fieldset>

      <div className="mt-4 grid gap-4">
        <TextBox
          id={`q-${id}-evidence`}
          label="Supporting evidence"
          hint="From any relevant source, including but not limited to the indicators above."
          value={answer.evidence}
          onChange={(v) => onChange((a) => void (a.evidence = v))}
        />
        <TextBox
          id={`q-${id}-interpretation`}
          label="Interpretation"
          value={answer.interpretation}
          onChange={(v) => onChange((a) => void (a.interpretation = v))}
        />
        <details open={remarksOpen} onToggle={(e) => setRemarksOpen(e.currentTarget.open)}>
          <summary className="cursor-pointer text-sm font-medium text-slate-800">Remarks</summary>
          <TextBox
            id={`q-${id}-remarks`}
            label="Remarks"
            value={answer.remarks}
            onChange={(v) => onChange((a) => void (a.remarks = v))}
          />
        </details>
      </div>
    </fieldset>
  );
}

function TextBox({
  id,
  label,
  hint,
  value,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-800">{label}</label>
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-slate-500">{hint}</p>
      )}
      <textarea
        id={id}
        rows={3}
        maxLength={LONG_TEXT_MAX}
        aria-describedby={hint ? `${id}-hint` : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={input}
      />
    </div>
  );
}
