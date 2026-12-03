import type { Profile } from "./assessment";

/** The profile fields confirmed by Dr Hasanah (BRIEF.md F1), with their on-screen labels. */
export const PROFILE_FIELDS: {
  key: keyof Profile;
  label: string;
  hint?: string;
  kind: "text" | "textarea" | "date";
}[] = [
  { key: "programmeName", label: "Programme name", hint: "For example: PeKa Sihat", kind: "text" },
  { key: "programmeOwner", label: "Programme owner (division)", kind: "text" },
  { key: "implementingAgency", label: "Implementing agency", kind: "text" },
  { key: "objectives", label: "Objectives", kind: "textarea" },
  { key: "targetPopulation", label: "Target population", kind: "textarea" },
  { key: "intendedOutcomes", label: "Intended outcomes", kind: "textarea" },
  { key: "periodCovered", label: "Period covered", hint: "For example: 2024 to 2025", kind: "text" },
  { key: "assessmentDate", label: "Assessment date", kind: "date" },
  {
    key: "assessmentTeam",
    label: "Assessment team",
    hint: "Roles or designations, not personal names (for example: M&E officer, programme manager)",
    kind: "textarea",
  },
];
