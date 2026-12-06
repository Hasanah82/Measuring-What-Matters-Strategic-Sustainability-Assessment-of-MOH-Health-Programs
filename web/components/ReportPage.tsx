"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import type { Assessment, Indicator } from "@/lib/assessment";
import { DECISION_OPTIONS, PROPOSED_NOTE } from "@/lib/decision";
import { DEMO_BANNER } from "@/lib/demo";
import { PROFILE_FIELDS } from "@/lib/profileFields";
import { REPORT_FOOTER, REPORT_TITLE, domainName, indicatorsByDomain, keyIndicators, reportPrintBlock, type PrintBlock } from "@/lib/report";
import { ILLUSTRATIVE_LABEL } from "@/lib/steps";
import { summarise } from "@/lib/summary";
import { formatDateTime, useAssessment } from "./AssessmentProvider";
import { DomainSection } from "./SummaryPage";

/**
 * The printable report (TICKETS.md Ticket 9). Reads the saved record and
 * changes nothing. Printing uses the browser's own print window; nothing
 * is sent anywhere. No score, total, percentage, rating or ranking.
 */

const TARGET_MET_TEXT: Record<string, string> = { yes: "Yes", partly: "Partly", no: "No", no_data: "No data" };
const sectionClass = "mt-8 break-before-auto";
const h2Class = "border-b border-slate-300 pb-1 text-xl font-semibold text-slate-900 break-after-avoid";

export function ReportPage() {
  const { store, snap } = useAssessment();
  const record = snap.status === "ready" || snap.status === "conflict" ? snap.record : null;

  if (snap.status === "loading" || snap.access === "checking") {
    return <p className="text-slate-600">Loading…</p>;
  }
  if (!record) {
    return (
      <section>
        <h1 className="text-2xl font-semibold text-slate-900">Report</h1>
        <p className="mt-4 rounded-md border border-slate-200 bg-white p-4 text-slate-700">
          There is no assessment open.{" "}
          <Link href="/" className="font-medium text-teal-800 underline">Go to Home</Link> to start or resume one.
        </p>
      </section>
    );
  }
  const block = reportPrintBlock(snap.status, store.hasUnsavedChanges());
  return (
    <>
      {block && <NotPrintable block={block} />}
      <Report
        record={record}
        block={block}
        onPrint={() => {
          // Save any pending typing first; print only if everything is saved.
          store.flush();
          if (reportPrintBlock(store.getSnapshot().status, store.hasUnsavedChanges()) === null) window.print();
        }}
      />
    </>
  );
}

const BLOCK_TEXT: Record<Exclude<PrintBlock, null>, string> = {
  conflict:
    "This report cannot be printed now: the saved assessment was changed in another tab or window, so what is shown here may not match it. Use the message at the top of the page to review and copy any unsaved changes, then reload to print the latest saved version.",
  unsaved:
    "This report cannot be printed now: some changes in this tab are not saved, so a printout would include information that is not saved. Use 'Try again' in the message at the top of the page; printing is available again once everything is saved.",
};

/** Shown instead of printing when the screen does not match the saved assessment. */
function NotPrintable({ block }: { block: Exclude<PrintBlock, null> }) {
  return (
    <>
      <div role="alert" className="mb-6 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900 print:hidden">
        <p className="font-semibold">Printing is not available.</p>
        <p className="mt-1">{BLOCK_TEXT[block]}</p>
      </div>
      {/* If someone prints anyway (for example Ctrl+P), only this notice is printed. */}
      <p className="hidden text-sm print:block">
        This report was not printed because the assessment on screen had unsaved or conflicting changes. Please print
        again once everything is saved.
      </p>
    </>
  );
}

function Report({ record, block, onPrint }: { record: Assessment; block: PrintBlock; onPrint: () => void }) {
  // "Report produced" is set again at the moment of printing (also for Ctrl+P).
  const [producedAt, setProducedAt] = useState(() => new Date().toISOString());
  useEffect(() => {
    const stamp = () => flushSync(() => setProducedAt(new Date().toISOString()));
    window.addEventListener("beforeprint", stamp);
    return () => window.removeEventListener("beforeprint", stamp);
  }, []);
  const p = record.profile;
  const option = DECISION_OPTIONS.find((o) => o.id === record.decision.option);
  const summary = summarise(record);
  const keys = keyIndicators(record);

  return (
    <article className={`text-slate-900 ${block ? "print:hidden" : ""}`}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="text-sm text-slate-600">
          <p>
            This report reads your saved assessment. It is made in your browser and nothing is sent anywhere. Printing
            uses your browser&apos;s print window, where you can choose &quot;Save as PDF&quot;.
          </p>
          <p className="mt-1">
            Take care where the report goes: a shared printer, a PDF saved to a shared or synced folder, or a copy sent
            by email can expose its contents. Handle printed and saved copies according to MOH document rules.
          </p>
        </div>
        <button
          type="button"
          onClick={onPrint}
          disabled={block !== null}
          className="rounded-md bg-teal-800 px-4 py-2 text-sm font-medium text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Print / Save as PDF
        </button>
      </div>

      {/* Title block */}
      <header className="border-b-2 border-slate-800 pb-4">
        <h1 className="text-2xl font-bold">
          {REPORT_TITLE}
          <span className="block text-xl font-semibold">{p.programmeName || "(programme name not entered)"}</span>
        </h1>
        <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 print:grid-cols-2">
          <Meta label="Period covered" value={p.periodCovered} />
          <Meta label="Assessment date" value={p.assessmentDate} />
          <Meta label="Assessment team" value={p.assessmentTeam} />
          <Meta label="Report produced" value={formatDateTime(producedAt)} />
          <Meta label="Last saved" value={record.lastSavedAt ? formatDateTime(record.lastSavedAt) : ""} />
        </dl>
        <p className="mt-3 text-sm font-semibold">{ILLUSTRATIVE_LABEL}</p>
        {record.isDemo && <p className="mt-1 text-sm font-semibold">{DEMO_BANNER}</p>}
        <p className="mt-1 text-xs text-slate-600">A dash (—) indicates information that has not been entered.</p>
      </header>

      {/* At a glance */}
      <section aria-labelledby="r-glance" className={sectionClass}>
        <h2 id="r-glance" className={h2Class}>At a glance</h2>
        <p className="mt-2 text-sm font-semibold">{PROPOSED_NOTE}</p>
        <ProposedOption option={option} />
        <dl>
          <Block label="Justification" value={record.decision.justification} />
        </dl>
        <NextSteps steps={record.decision.nextSteps} />
      </section>

      {/* Programme profile */}
      <section aria-labelledby="r-profile" className={sectionClass}>
        <h2 id="r-profile" className={h2Class}>Programme profile</h2>
        <dl className="mt-2 space-y-2 text-sm">
          {PROFILE_FIELDS.map((f) => (
            <Block key={f.key} label={f.label} value={p[f.key]} />
          ))}
        </dl>
      </section>

      {/* Existing programme data */}
      <section aria-labelledby="r-existing" className={sectionClass}>
        <h2 id="r-existing" className={h2Class}>Existing programme data</h2>
        <p className="mt-1 text-sm text-slate-700">
          Figures are shown exactly as reported; nothing is calculated or added up. The full indicator list is in the
          Annex.
        </p>
        <h3 className="mt-4 font-semibold break-after-avoid">Key indicators</h3>
        {keys.length === 0 ? (
          <p className="text-sm text-slate-600">No key indicators marked.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {keys.map((i) => (
              <IndicatorCard key={i.id} i={i} showDomain />
            ))}
          </ul>
        )}

        <h3 className="mt-5 font-semibold break-after-avoid">Expenditure</h3>
        {record.expenditure.length === 0 ? (
          <p className="text-sm text-slate-600">No expenditure entered.</p>
        ) : (
          <table className="mt-2 w-full table-fixed border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-400">
                {["Financial year / Reporting period", "Budget allocated", "Actual spending", "Of which OPEX", "Of which CAPEX", "Source", "Remarks"].map((h) => (
                  <th key={h} scope="col" className="p-1 align-bottom font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {record.expenditure.map((e) => (
                <tr key={e.id} className="break-inside-avoid border-b border-slate-200 align-top">
                  {[e.year, e.budgetAllocated, e.actualSpending, e.opex, e.capex, e.source, e.remarks].map((v, n) => (
                    <td key={n} className="whitespace-pre-wrap break-words p-1">{v || "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h3 className="mt-5 font-semibold break-after-avoid">Outcome data</h3>
        <dl className="text-sm">
          <Block label="Available outcome evidence" value={record.outcomeEvidence} />
          <Block label="Source" value={record.outcomeSource} />
        </dl>
      </section>

      {/* Findings by domain */}
      <section aria-labelledby="r-findings" className={sectionClass}>
        <h2 id="r-findings" className={h2Class}>Assessment findings by domain</h2>
        <p className="mt-1 text-sm text-slate-700">
          Grouped as in the Assessment Summary. Counts are numbers of questions or indicators for each domain
          separately. Nothing is scored, rated or ranked.
        </p>
        <div className="mt-4 space-y-6">
          {summary.domains.map((d) => (
            <DomainSection key={d.domain} d={d} inReport />
          ))}
        </div>
      </section>

      {/* Proposed decision */}
      <section aria-labelledby="r-decision" className={sectionClass}>
        <h2 id="r-decision" className={h2Class}>Proposed decision</h2>
        <p className="mt-2 text-sm font-semibold">{PROPOSED_NOTE}</p>
        <ProposedOption option={option} />
        <dl>
          <Block label="Justification" value={record.decision.justification} />
        </dl>
        <h3 className="mt-3 font-semibold break-after-avoid">Recommendations</h3>
        {record.decision.recommendations.length === 0 ? (
          <p className="text-sm text-slate-600">None entered.</p>
        ) : (
          <ol className="mt-1 list-decimal space-y-1 pl-6 text-sm">
            {record.decision.recommendations.map((r, n) => (
              <li key={n} className="break-inside-avoid whitespace-pre-wrap break-words">{r || "—"}</li>
            ))}
          </ol>
        )}
        <NextSteps steps={record.decision.nextSteps} />
      </section>

      {/* Annex */}
      <section aria-labelledby="r-annex" className={`${sectionClass} print:break-before-page`}>
        <h2 id="r-annex" className={h2Class}>Annex: Full indicator list</h2>
        <p className="mt-1 text-sm text-slate-700">
          All indicators, grouped by sustainability domain, with every value exactly as entered.
        </p>
        {indicatorsByDomain(record).map((g) => (
          <div key={g.name} className="mt-4">
            <h3 className="font-semibold break-after-avoid">{g.name}</h3>
            {g.indicators.length === 0 ? (
              <p className="text-sm text-slate-600">None.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {g.indicators.map((i) => (
                  <IndicatorCard key={i.id} i={i} full />
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>

      {/* Also printed once at the end, in case the browser does not print page footers. */}
      <p className="mt-10 border-t border-slate-300 pt-2 text-xs text-slate-600 break-inside-avoid">{REPORT_FOOTER}</p>
    </article>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="inline font-semibold">{label}: </dt>
      <dd className="inline whitespace-pre-wrap break-words">{value || "—"}</dd>
    </div>
  );
}

function Block({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-2 break-inside-avoid text-sm">
      <dt className="font-semibold">{label}</dt>
      <dd className="whitespace-pre-wrap break-words">{value || "—"}</dd>
    </div>
  );
}

function ProposedOption({ option }: { option: (typeof DECISION_OPTIONS)[number] | undefined }) {
  return (
    <dl className="mt-2 text-sm">
      <div className="break-inside-avoid">
        <dt className="font-semibold">Proposed option</dt>
        <dd>{option ? <><span className="font-semibold">{option.label}</span>: {option.description}</> : "No option chosen."}</dd>
      </div>
    </dl>
  );
}

function NextSteps({ steps }: { steps: Assessment["decision"]["nextSteps"] }) {
  return (
    <>
      <h3 className="mt-3 text-sm font-semibold break-after-avoid">Next steps</h3>
      {steps.length === 0 ? (
        <p className="text-sm text-slate-600">None entered.</p>
      ) : (
        <table className="mt-1 w-full table-fixed border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-400">
              <th scope="col" className="w-1/2 p-1 font-semibold">Action</th>
              <th scope="col" className="p-1 font-semibold">Responsible (role or designation)</th>
              <th scope="col" className="p-1 font-semibold">Timeframe</th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.id} className="break-inside-avoid border-b border-slate-200 align-top">
                <td className="whitespace-pre-wrap break-words p-1">{s.action || "—"}</td>
                <td className="whitespace-pre-wrap break-words p-1">{s.responsible || "—"}</td>
                <td className="whitespace-pre-wrap break-words p-1">{s.timeframe || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

function IndicatorCard({ i, showDomain = false, full = false }: { i: Indicator; showDomain?: boolean; full?: boolean }) {
  const rows: [string, string][] = [
    ...(showDomain ? ([["Sustainability domain", domainName(i.domain) + (i.domainSuggested ? " (suggested, not yet reviewed)" : "")]] as [string, string][]) : []),
    ...(full
      ? ([
          ["Level", i.level],
          ["GMEC dimension", i.gmecDimension],
          ["Type", i.type ?? "Not yet chosen"],
          ["Frequency", i.frequency],
        ] as [string, string][])
      : []),
    ["Target", i.target],
    ["Achievement", i.achievement],
    ["Period", i.period],
    ["Source", i.source],
    ["Target met?", i.targetMet ? TARGET_MET_TEXT[i.targetMet] : "Not yet chosen"],
    ...(full
      ? ([
          ["Key indicator", i.keyIndicator === null ? "Not yet chosen" : i.keyIndicator ? "Yes" : "No"],
          ...(i.domainSuggested ? [["Sustainability domain", "Suggested, not yet reviewed"]] : []),
          ["Remarks", i.remarks],
        ] as [string, string][])
      : []),
  ];
  return (
    <li className="break-inside-avoid rounded border border-slate-200 p-2 text-xs">
      <p className="text-sm font-semibold">
        {i.code && <span className="mr-2">{i.code}</span>}
        <span className="whitespace-pre-wrap break-words">{i.indicator || "(no indicator name)"}</span>
        {!full && i.keyIndicator && <span className="ml-2 font-normal">(key indicator)</span>}
      </p>
      <dl className="mt-1 grid gap-x-4 gap-y-0.5 sm:grid-cols-2 print:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="inline font-semibold">{label}: </dt>
            <dd className="inline whitespace-pre-wrap break-words">{value || "—"}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
