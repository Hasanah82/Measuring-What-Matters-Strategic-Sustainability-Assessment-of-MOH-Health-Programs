"use client";

import Link from "next/link";
import { LONG_TEXT_MAX, SHORT_TEXT_MAX, type Profile } from "@/lib/assessment";
import { useAssessment } from "./AssessmentProvider";

type FieldDef = {
  key: keyof Profile;
  label: string;
  hint?: string;
  kind: "text" | "textarea" | "date";
};

// The profile fields confirmed by Dr Hasanah (BRIEF.md F1).
const FIELDS: FieldDef[] = [
  { key: "programmeName", label: "Programme name", hint: "For example: PeKa Sihat", kind: "text" },
  { key: "programmeOwner", label: "Programme owner (division)", kind: "text" },
  { key: "implementingAgency", label: "Implementing agency", kind: "text" },
  { key: "objectives", label: "Objectives", kind: "textarea" },
  { key: "targetPopulation", label: "Target population", kind: "textarea" },
  { key: "intendedOutcomes", label: "Intended outcomes", kind: "textarea" },
  { key: "periodCovered", label: "Period covered", hint: "For example: 2024 to 2025", kind: "text" },
  { key: "assessmentDate", label: "Assessment date", kind: "date" },
  { key: "assessmentTeam", label: "Assessment team", hint: "Names or roles of the people taking part", kind: "textarea" },
];

const inputClass =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-slate-900 " +
  "focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-teal-700 disabled:bg-slate-100";

export function ProfileForm() {
  const { store, snap } = useAssessment();

  if (snap.status === "loading") return <p className="mt-4 text-slate-600">Loading…</p>;

  if (!snap.record || (snap.status !== "ready" && snap.status !== "conflict")) {
    return (
      <p className="mt-4 rounded-md border border-slate-200 bg-white p-4 text-slate-700">
        There is no assessment open.{" "}
        <Link href="/" className="font-medium text-teal-800 underline">Go to Home</Link> to start or resume one.
      </p>
    );
  }

  const profile = snap.record.profile;
  const locked = snap.status !== "ready";

  return (
    <div className="mt-6 space-y-8">
      <fieldset disabled={locked} className="rounded-md border border-slate-200 bg-white p-4 sm:p-6">
        <legend className="px-1 text-lg font-semibold text-slate-900">Programme profile</legend>
        <div className="mt-2 grid gap-5 md:grid-cols-2">
          {FIELDS.map((f) => {
            const id = `profile-${f.key}`;
            const hintId = f.hint ? `${id}-hint` : undefined;
            const common = {
              id,
              name: f.key,
              value: profile[f.key],
              "aria-describedby": hintId,
              onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                const value = e.target.value;
                store.update((a) => {
                  a.profile[f.key] = value;
                });
              },
              className: inputClass,
            };
            return (
              <div key={f.key} className={f.kind === "textarea" ? "md:col-span-2" : undefined}>
                <label htmlFor={id} className="block text-sm font-medium text-slate-800">
                  {f.label}
                </label>
                {f.hint && (
                  <p id={hintId} className="text-sm text-slate-500">
                    {f.hint}
                  </p>
                )}
                {f.kind === "textarea" ? (
                  <textarea {...common} rows={3} maxLength={LONG_TEXT_MAX} />
                ) : (
                  <input {...common} type={f.kind} maxLength={SHORT_TEXT_MAX} />
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      <section className="rounded-md border border-dashed border-slate-300 p-4 sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Existing programme data</h2>
        <p className="mt-2 text-slate-600">Coming soon.</p>
      </section>
    </div>
  );
}
