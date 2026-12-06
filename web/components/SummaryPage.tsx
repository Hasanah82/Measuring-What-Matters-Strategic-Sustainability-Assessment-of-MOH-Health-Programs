"use client";

import Link from "next/link";
import { RESPONSE_OPTIONS } from "@/lib/framework";
import {
  EVIDENCE_GAP_NOTE,
  SUMMARY_GROUPS,
  summarise,
  type DomainSummary,
  type SummaryIndicator,
  type SummaryItem,
} from "@/lib/summary";
import { useAssessment } from "./AssessmentProvider";

/**
 * Step 3: Assessment summary (TICKETS.md, Ticket 7). Read-only.
 * Groups and counts only: no score, total, percentage, rating, ranking,
 * verdict or overall label, for the programme or for any domain.
 * Every group uses the same neutral style (no traffic-light colours).
 */

const TARGET_MET_TEXT: Record<string, string> = { yes: "Yes", partly: "Partly", no: "No", no_data: "No data" };
const responseLabel = (id: SummaryItem["response"]) => RESPONSE_OPTIONS.find((o) => o.id === id)?.label ?? "Not answered";

export function SummaryPage() {
  const { snap } = useAssessment();
  const record = snap.status === "ready" || snap.status === "conflict" ? snap.record : null;

  return (
    <section>
      <h1 className="text-2xl font-semibold text-slate-900">Step 3: Assessment summary</h1>
      {snap.status === "loading" || snap.access === "checking" ? (
        <p className="mt-4 text-slate-600">Loading…</p>
      ) : !record ? (
        <p className="mt-4 rounded-md border border-slate-200 bg-white p-4 text-slate-700">
          There is no assessment open.{" "}
          <Link href="/" className="font-medium text-teal-800 underline">Go to Home</Link> to start or resume one.
        </p>
      ) : (
        <SummaryBody summary={summarise(record)} />
      )}
      <nav aria-label="Previous and next" className="mt-8 flex flex-wrap justify-between gap-2">
        <Link href="/assessment/5" className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100">
          ← Previous: Domain 5
        </Link>
        <Link href="/decision" className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100">
          Next: Decision →
        </Link>
      </nav>
    </section>
  );
}

function SummaryBody({ summary }: { summary: ReturnType<typeof summarise> }) {
  return (
    <div className="mt-4 space-y-8">
      <p className="text-sm text-slate-700">
        This summary groups the assessment team&apos;s responses for each domain. It does not score, rate or rank the
        programme or any domain. Counts are numbers of questions or indicators, shown for each domain separately. To
        change anything, use the domain pages.
      </p>
      <nav aria-label="Domains on this page" className="text-sm">
        <span className="font-medium text-slate-700">Go to: </span>
        {summary.domains.map((d, i) => (
          <span key={d.domain}>
            {i > 0 && " · "}
            <a href={`#summary-d${d.domain}`} className="text-teal-800 underline">Domain {d.domain}</a>
          </span>
        ))}
      </nav>
      {summary.domains.map((d) => (
        <DomainSection key={d.domain} d={d} />
      ))}
      {summary.unlinkedIndicators.length > 0 && (
        <section aria-labelledby="summary-unlinked" className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
          <h2 id="summary-unlinked" className="text-lg font-semibold text-slate-900">Indicators not linked to a domain</h2>
          <p className="mt-1 text-sm text-slate-600">
            These indicators have no sustainability domain yet. Choose one on the{" "}
            <Link href="/profile" className="font-medium text-teal-800 underline">Programme profile</Link> step.
          </p>
          <IndicatorList items={summary.unlinkedIndicators} />
          {summary.unlinkedIndicators.some((i) => i.targetMet === "no_data") && (
            <p className="mt-2 text-sm text-slate-600">{EVIDENCE_GAP_NOTE}</p>
          )}
        </section>
      )}
    </div>
  );
}

/** One domain's grouped findings. Also used by the report (inReport: no edit link, headings one level lower). */
export function DomainSection({ d, inReport = false }: { d: DomainSummary; inReport?: boolean }) {
  const id = `${inReport ? "report" : "summary"}-d${d.domain}`;
  const c = d.indicatorCounts;
  const H2 = inReport ? "h3" : "h2";
  const H3 = inReport ? "h4" : "h3";
  return (
    <section aria-labelledby={id} className="rounded-md border border-slate-200 bg-white p-4 sm:p-6 print:border-0 print:p-0">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <H2 id={id} className="text-lg font-semibold text-slate-900 break-after-avoid">
          Domain {d.domain}: {d.name}
        </H2>
        {!inReport && (
          <Link href={`/assessment/${d.domain}`} className="text-sm font-medium text-teal-800 underline">
            Edit in Domain {d.domain}
          </Link>
        )}
      </div>

      <dl className="mt-3 space-y-1 text-sm text-slate-700">
        <div>
          <dt className="inline font-medium">Number of questions: </dt>
          <dd className="inline">{SUMMARY_GROUPS.map((g) => `${g.label} ${d.questionCounts[g.id]}`).join(" · ")}</dd>
        </div>
        <div>
          <dt className="inline font-medium">Number of indicators (linked, by &quot;Target met?&quot;): </dt>
          <dd className="inline">
            Yes {c.yes} · Partly {c.partly} · No {c.no} · No data {c.no_data} · Not yet chosen {c.notChosen}
          </dd>
        </div>
      </dl>

      {d.keyIndicators.length > 0 && (
        <div className="mt-4">
          <H3 className="font-semibold text-slate-900">Key indicators</H3>
          <IndicatorList items={d.keyIndicators} />
        </div>
      )}

      {d.suggestedIndicators.length > 0 && (
        <div className="mt-4">
          <H3 className="font-semibold text-slate-900">Indicators with a suggested domain (not yet reviewed)</H3>
          <p className="text-sm text-slate-600">
            The app suggested this domain from the GMEC dimension. The assessment team should confirm or change it on
            the Programme profile step.
          </p>
          <IndicatorList items={d.suggestedIndicators} />
        </div>
      )}

      {SUMMARY_GROUPS.map((g) => (
        <div key={g.id} className="mt-5 border-t border-slate-200 pt-4">
          <H3 className="font-semibold text-slate-900 break-after-avoid">{g.label}</H3>
          {g.id === "gap" && <p className="text-sm text-slate-600">{EVIDENCE_GAP_NOTE}</p>}
          {d.groups[g.id].length === 0 && !(g.id === "gap" && d.noDataIndicators.length > 0) ? (
            <p className="mt-1 text-sm text-slate-500">None.</p>
          ) : (
            <ul className="mt-2 space-y-3">
              {d.groups[g.id].map((item) => (
                <Item key={item.questionId} item={item} />
              ))}
            </ul>
          )}
          {g.id === "gap" && d.noDataIndicators.length > 0 && (
            <div className="mt-3">
              <p className="text-sm font-medium text-slate-800">Indicators with &quot;No data&quot;</p>
              <IndicatorList items={d.noDataIndicators} />
            </div>
          )}
        </div>
      ))}

      <div className="mt-5 border-t border-slate-200 pt-4">
        <H3 className="font-semibold text-slate-900">Domain notes</H3>
        <dl className="mt-2 space-y-2 text-sm">
          <div>
            <dt className="font-medium text-slate-800">Implementation challenges</dt>
            <dd className="whitespace-pre-wrap break-words text-slate-700">{d.challenges || "—"}</dd>
          </div>
          <div>
            <dt className="font-medium text-slate-800">Evidence gaps / missing information</dt>
            <dd className="whitespace-pre-wrap break-words text-slate-700">{d.evidenceGaps || "—"}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

function Item({ item }: { item: SummaryItem }) {
  return (
    <li className="break-inside-avoid rounded-md border border-slate-200 p-3 text-sm">
      <p className="font-medium text-slate-900">
        Question {item.questionId}: {item.questionText}
      </p>
      <p className="mt-1 text-slate-700">
        <span className="font-medium">Response:</span> {responseLabel(item.response)}
      </p>
      <dl className="mt-1 space-y-1 text-slate-700">
        <Detail label="Supporting evidence" value={item.evidence} />
        <Detail label="Interpretation" value={item.interpretation} />
        {item.remarks && <Detail label="Remarks" value={item.remarks} />}
      </dl>
    </li>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="inline font-medium">{label}: </dt>
      <dd className="inline whitespace-pre-wrap break-words">{value || "—"}</dd>
    </div>
  );
}

function IndicatorList({ items }: { items: SummaryIndicator[] }) {
  return (
    <ul className="mt-1 space-y-1 text-sm text-slate-700">
      {items.map((i, n) => (
        <li key={`${i.code}-${n}`}>
          <span className="font-medium">{i.code || "(no code)"}</span>{" "}
          <span className="break-words">{i.indicator || "(no indicator name)"}</span>
          {" · Target met?: "}
          {i.targetMet ? TARGET_MET_TEXT[i.targetMet] : "Not yet chosen"}
          {i.domainSuggested && <span className="text-slate-500"> · domain suggested, not yet reviewed</span>}
        </li>
      ))}
    </ul>
  );
}
