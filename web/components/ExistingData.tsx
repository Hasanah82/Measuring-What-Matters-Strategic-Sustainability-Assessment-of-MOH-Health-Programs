"use client";

import { useEffect, useState } from "react";
import { LONG_TEXT_MAX, SHORT_TEXT_MAX, newId, type Assessment, type Indicator } from "@/lib/assessment";
import {
  EXPENDITURE_FIELDS,
  INDICATOR_TEXT_FIELDS,
  MAX_EXPENDITURE_ROWS,
  MAX_INDICATORS,
  expenditureName,
  indicatorName,
  newExpenditure,
  newIndicator,
  setIndicatorDomain,
  acceptSuggestedDomain,
} from "@/lib/existingData";
import { DOMAINS } from "@/lib/framework";
import { useAssessment } from "./AssessmentProvider";
import { Confirm } from "./Confirm";
import { CsvImport } from "./CsvImport";

/**
 * Existing programme data (BRIEF.md F2): indicators, expenditure and
 * outcome data. Figures are kept exactly as typed. Nothing on this page
 * calculates, adds up or counts anything.
 */

const input =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 " +
  "focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-teal-700 disabled:bg-slate-100";
const smallButton =
  "rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100";
const addButton =
  "rounded-md bg-teal-800 px-4 py-2 text-sm font-medium text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50";

const NOT_CHOSEN = "Not yet chosen";
const TARGET_MET_TEXT: Record<string, string> = {
  yes: "Yes",
  partly: "Partly",
  no: "No",
  no_data: "No data (evidence gap)",
};

function domainText(d: Indicator["domain"]) {
  return d === null ? NOT_CHOSEN : `${d}. ${DOMAINS.find((x) => x.number === d)?.name}`;
}
function keyText(k: Indicator["keyIndicator"]) {
  return k === null ? NOT_CHOSEN : k ? "Yes" : "No";
}

export function ExistingData({ locked }: { locked: boolean }) {
  const { store, snap } = useAssessment();
  const [openId, setOpenId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ kind: "indicator" | "expenditure"; id: string } | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const record = snap.record!;

  // Editing permission lost (another tab, conflict): close any pending Remove question.
  if (locked && removing) setRemoving(null);

  // Move the cursor into a newly added row once it is on screen.
  useEffect(() => {
    if (focusId) document.getElementById(focusId)?.focus();
  }, [focusId]);

  const edit = (change: (a: Assessment) => void) => store.update(change);

  function addIndicator() {
    const id = newId();
    edit((a) => {
      a.indicators.push(newIndicator(id));
    });
    setOpenId(id);
    setFocusId(`ind-${id}-code`);
  }

  function addExpenditure() {
    const id = newId();
    edit((a) => {
      a.expenditure.push(newExpenditure(id));
    });
    setFocusId(`exp-${id}-year`);
  }

  function remove() {
    if (!removing || locked) return;
    const { kind, id } = removing;
    edit((a) => {
      if (kind === "indicator") a.indicators = a.indicators.filter((r) => r.id !== id);
      else a.expenditure = a.expenditure.filter((r) => r.id !== id);
    });
    if (openId === id) setOpenId(null);
    setRemoving(null);
  }

  return (
    <section aria-labelledby="existing-data" className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
      <h2 id="existing-data" className="text-lg font-semibold text-slate-900">Existing programme data</h2>
      <p className="mt-1 text-sm text-slate-600">
        Record existing evidence as it was reported. Figures are kept exactly as typed; nothing is calculated or
        added up.
      </p>

      {/* ---------------- Indicators ---------------- */}
      <h3 className="mt-6 font-semibold text-slate-900">Indicators</h3>
      {record.indicators.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No indicators added yet.</p>
      ) : (
        <>
          <div
            aria-hidden="true"
            className="mt-3 hidden gap-3 border-b border-slate-200 px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 lg:grid lg:grid-cols-[7rem_minmax(0,1fr)_11rem_6rem_9rem_9.5rem]"
          >
            <span>Code</span>
            <span>Indicator</span>
            <span>Sustainability domain</span>
            <span>Key indicator</span>
            <span>Target met?</span>
            <span />
          </div>
          <ul className="mt-2 space-y-2 lg:mt-0 lg:space-y-0 lg:divide-y lg:divide-slate-100">
            {record.indicators.map((ind, i) => {
              const name = indicatorName(ind, i + 1);
              const open = openId === ind.id;
              return (
                <li key={ind.id} className="rounded-md border border-slate-200 p-3 lg:rounded-none lg:border-0">
                  <div className="grid gap-1 text-sm lg:grid-cols-[7rem_minmax(0,1fr)_11rem_6rem_9rem_9.5rem] lg:items-center lg:gap-3">
                    <Cell label="Code">{ind.code || "—"}</Cell>
                    <Cell label="Indicator">
                      <span className="line-clamp-2 break-words">{ind.indicator || "—"}</span>
                    </Cell>
                    <Cell label="Sustainability domain">
                      {domainText(ind.domain)}
                      {ind.domainSuggested && ind.domain !== null && <span className="text-slate-500"> (suggested)</span>}
                    </Cell>
                    <Cell label="Key indicator">{keyText(ind.keyIndicator)}</Cell>
                    <Cell label="Target met?">{ind.targetMet ? TARGET_MET_TEXT[ind.targetMet] : NOT_CHOSEN}</Cell>
                    <div className="mt-2 flex gap-2 lg:mt-0 lg:justify-end">
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`ind-${ind.id}-details`}
                        aria-label={`${open ? "Close" : locked ? "View" : "Edit"} ${name}`}
                        onClick={() => setOpenId(open ? null : ind.id)}
                        className={smallButton}
                      >
                        {open ? "Close" : locked ? "View" : "Edit"}
                      </button>
                      {!locked && (
                        <button
                          type="button"
                          aria-label={`Remove ${name}`}
                          onClick={() => setRemoving({ kind: "indicator", id: ind.id })}
                          className={smallButton}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  {removing?.kind === "indicator" && removing.id === ind.id && (
                    <Confirm
                      title={`Remove ${name}?`}
                      confirmLabel="Yes, remove it"
                      onConfirm={remove}
                      onCancel={() => setRemoving(null)}
                    >
                      This removes the indicator and everything entered for it.
                    </Confirm>
                  )}
                  {open && <IndicatorEditor indicator={ind} name={name} locked={locked} edit={edit} onDone={() => setOpenId(null)} />}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {!locked && (
        <div className="mt-3 flex flex-wrap items-start gap-2">
          <button type="button" onClick={addIndicator} disabled={record.indicators.length >= MAX_INDICATORS} className={addButton}>
            Add indicator
          </button>
          <CsvImport locked={locked} />
          {record.indicators.length >= MAX_INDICATORS && (
            <p className="basis-full text-sm text-slate-600">The maximum of {MAX_INDICATORS} indicators has been reached.</p>
          )}
        </div>
      )}

      {/* ---------------- Expenditure ---------------- */}
      <h3 className="mt-8 font-semibold text-slate-900">Expenditure</h3>
      <p className="mt-1 text-sm text-slate-600">
        One row per financial year or reporting period. Type figures exactly as in the source, for example
        &quot;RM 1,200,000&quot;.
      </p>
      {record.expenditure.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No expenditure added yet.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {record.expenditure.map((row, i) => {
            const name = expenditureName(row, i + 1);
            return (
              <li key={row.id}>
                <fieldset disabled={locked} className="rounded-md border border-slate-200 p-3 sm:p-4">
                  <legend className="px-1 text-sm font-semibold text-slate-800">{name}</legend>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {EXPENDITURE_FIELDS.map((f) => {
                      const id = `exp-${row.id}-${f.key}`;
                      const common = {
                        id,
                        value: row[f.key] as string,
                        onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                          const value = e.target.value;
                          edit((a) => {
                            const r = a.expenditure.find((x) => x.id === row.id);
                            if (r) (r[f.key] as string) = value;
                          });
                        },
                        className: input,
                      };
                      return (
                        <div key={f.key} className={f.kind === "textarea" ? "sm:col-span-2 lg:col-span-3" : undefined}>
                          <label htmlFor={id} className="block text-sm font-medium text-slate-800">
                            {f.label}
                          </label>
                          {f.kind === "textarea" ? (
                            <textarea {...common} rows={2} maxLength={LONG_TEXT_MAX} />
                          ) : (
                            <input {...common} type="text" maxLength={SHORT_TEXT_MAX} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </fieldset>
                {!locked && (
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => setRemoving({ kind: "expenditure", id: row.id })}
                    className={`${smallButton} mt-2`}
                  >
                    Remove
                  </button>
                )}
                {removing?.kind === "expenditure" && removing.id === row.id && (
                  <Confirm
                    title={`Remove ${name}?`}
                    confirmLabel="Yes, remove it"
                    onConfirm={remove}
                    onCancel={() => setRemoving(null)}
                  >
                    This removes the row and everything entered in it.
                  </Confirm>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!locked && (
        <div className="mt-3">
          <button type="button" onClick={addExpenditure} disabled={record.expenditure.length >= MAX_EXPENDITURE_ROWS} className={addButton}>
            Add financial year / reporting period
          </button>
          {record.expenditure.length >= MAX_EXPENDITURE_ROWS && (
            <p className="mt-1 text-sm text-slate-600">The maximum of {MAX_EXPENDITURE_ROWS} rows has been reached.</p>
          )}
        </div>
      )}

      {/* ---------------- Outcome data ---------------- */}
      <h3 className="mt-8 font-semibold text-slate-900">Outcome data</h3>
      <fieldset disabled={locked} className="mt-2 grid gap-4">
        <div>
          <label htmlFor="outcome-evidence" className="block text-sm font-medium text-slate-800">
            Available outcome evidence
          </label>
          <textarea
            id="outcome-evidence"
            rows={4}
            maxLength={LONG_TEXT_MAX}
            value={record.outcomeEvidence}
            onChange={(e) => {
              const value = e.target.value;
              edit((a) => {
                a.outcomeEvidence = value;
              });
            }}
            className={input}
          />
        </div>
        <div>
          <label htmlFor="outcome-source" className="block text-sm font-medium text-slate-800">
            Source of the outcome evidence
          </label>
          <input
            id="outcome-source"
            type="text"
            maxLength={SHORT_TEXT_MAX}
            value={record.outcomeSource}
            onChange={(e) => {
              const value = e.target.value;
              edit((a) => {
                a.outcomeSource = value;
              });
            }}
            className={input}
          />
        </div>
      </fieldset>
    </section>
  );
}

/** One value in the compact list. On narrow screens its label is shown; on wide screens the column heading is. */
function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 lg:sr-only">{label}: </span>
      <span>{children}</span>
    </div>
  );
}

function IndicatorEditor({
  indicator,
  name,
  locked,
  edit,
  onDone,
}: {
  indicator: Indicator;
  name: string;
  locked: boolean;
  edit: (change: (a: Assessment) => void) => void;
  onDone: () => void;
}) {
  const id = (key: string) => `ind-${indicator.id}-${key}`;
  const change = (apply: (ind: Indicator) => void) =>
    edit((a) => {
      const ind = a.indicators.find((x) => x.id === indicator.id);
      if (ind) apply(ind);
    });

  const textField = (f: (typeof INDICATOR_TEXT_FIELDS)[number]) => {
    const hintId = f.hint ? `${id(f.key)}-hint` : undefined;
    const common = {
      id: id(f.key),
      value: indicator[f.key] as string,
      "aria-describedby": hintId,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const value = e.target.value;
        change((ind) => {
          (ind[f.key] as string) = value;
        });
      },
      className: input,
    };
    return (
      <div key={f.key} className={f.kind === "textarea" ? "sm:col-span-2" : undefined}>
        <label htmlFor={id(f.key)} className="block text-sm font-medium text-slate-800">
          {f.label}
        </label>
        {f.hint && (
          <p id={hintId} className="text-xs text-slate-500">
            {f.hint}
          </p>
        )}
        {f.kind === "textarea" ? (
          <textarea {...common} rows={2} maxLength={LONG_TEXT_MAX} />
        ) : (
          <input {...common} type="text" maxLength={SHORT_TEXT_MAX} />
        )}
      </div>
    );
  };

  // Remarks start open if there is text; after that, only the user opens or closes them.
  const [remarksOpen, setRemarksOpen] = useState(indicator.remarks !== "");
  const fields = INDICATOR_TEXT_FIELDS.filter((f) => f.key !== "remarks");
  const remarks = INDICATOR_TEXT_FIELDS.find((f) => f.key === "remarks")!;

  return (
    <div id={id("details")} className="mt-3 rounded-md border border-teal-200 bg-teal-50/40 p-3 sm:p-4">
      <fieldset disabled={locked}>
        <legend className="px-1 text-sm font-semibold text-slate-800">{name}: details</legend>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {fields.map(textField)}

          <div>
            <label htmlFor={id("type")} className="block text-sm font-medium text-slate-800">Type</label>
            <select
              id={id("type")}
              value={indicator.type ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                change((ind) => {
                  ind.type = v === "Indikator" || v === "Pelaporan" ? v : null;
                });
              }}
              className={input}
            >
              <option value="">{NOT_CHOSEN}</option>
              <option value="Indikator">Indikator</option>
              <option value="Pelaporan">Pelaporan</option>
            </select>
          </div>

          <div>
            <label htmlFor={id("domain")} className="block text-sm font-medium text-slate-800">Sustainability domain</label>
            {indicator.domainSuggested && indicator.domain !== null && (
              <p id={id("domain-hint")} className="text-xs text-slate-500">
                Suggested by the app. Accept it, or choose a different domain.
              </p>
            )}
            <select
              id={id("domain")}
              value={indicator.domain ?? ""}
              onChange={(e) => {
                const n = Number(e.target.value);
                change((ind) => setIndicatorDomain(ind, n >= 1 && n <= 5 ? (n as 1 | 2 | 3 | 4 | 5) : null));
              }}
              className={input}
            >
              <option value="">{NOT_CHOSEN}</option>
              {DOMAINS.map((d) => (
                <option key={d.number} value={d.number}>
                  {d.number}. {d.name}
                </option>
              ))}
            </select>
            {indicator.domainSuggested && indicator.domain !== null && (
              <button
                type="button"
                onClick={() => change((ind) => acceptSuggestedDomain(ind))}
                aria-describedby={id("domain-hint")}
                className="mt-2 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100"
              >
                Accept suggestion
              </button>
            )}
          </div>

          <div>
            <label htmlFor={id("keyIndicator")} className="block text-sm font-medium text-slate-800">Key indicator</label>
            <select
              id={id("keyIndicator")}
              value={indicator.keyIndicator === null ? "" : indicator.keyIndicator ? "yes" : "no"}
              onChange={(e) => {
                const v = e.target.value;
                change((ind) => {
                  ind.keyIndicator = v === "" ? null : v === "yes";
                });
              }}
              className={input}
            >
              <option value="">{NOT_CHOSEN}</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </div>

          <div>
            <label htmlFor={id("targetMet")} className="block text-sm font-medium text-slate-800">Target met?</label>
            <p id={id("targetMet-hint")} className="text-xs text-slate-500">
              Chosen by the assessment team. &quot;No data&quot; is an evidence gap, not a sign of poor performance.
            </p>
            <select
              id={id("targetMet")}
              aria-describedby={id("targetMet-hint")}
              value={indicator.targetMet ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                change((ind) => {
                  ind.targetMet = v === "yes" || v === "partly" || v === "no" || v === "no_data" ? v : null;
                });
              }}
              className={input}
            >
              <option value="">{NOT_CHOSEN}</option>
              <option value="yes">Yes</option>
              <option value="partly">Partly</option>
              <option value="no">No</option>
              <option value="no_data">No data</option>
            </select>
          </div>

          <details
            className="sm:col-span-2"
            open={remarksOpen}
            onToggle={(e) => setRemarksOpen(e.currentTarget.open)}
          >
            <summary className="cursor-pointer text-sm font-medium text-slate-800">Remarks</summary>
            {textField({ ...remarks, label: "Remarks" })}
          </details>
        </div>
      </fieldset>
      <button type="button" onClick={onDone} className={`${smallButton} mt-3`}>
        Done
      </button>
    </div>
  );
}
