import { z } from "zod";
import { DOMAINS, RESPONSE_OPTIONS } from "./framework";

/**
 * The one saved Assessment record (ARCHITECTURE.md section 3).
 *
 * It holds every field Version 1 needs, so later tickets add screens
 * without changing saved work. Rules:
 * - Text, including every figure (targets, achievements, money), is
 *   stored exactly as typed. "" means blank (nothing entered), "0" is
 *   zero. Nothing is ever calculated from these values.
 * - A choice that has not been made is null ("not yet chosen" or
 *   "unanswered"). It is never filled in with a default judgement.
 *   "Not applicable" is only ever an explicit answer.
 * - A missing field makes the record invalid; it is never guessed.
 * - There are no scores, weights, totals, ratings or rankings.
 * - `version` changes whenever this shape changes, so older saves can
 *   be upgraded safely and newer ones are not misread.
 */
export const SCHEMA_VERSION = 1;

/** Limits keep the record a sensible size. Inputs use the same limits. */
export const SHORT_TEXT_MAX = 500;
export const LONG_TEXT_MAX = 20_000;

const shortText = z.string().max(SHORT_TEXT_MAX);
const longText = z.string().max(LONG_TEXT_MAX);
const rowId = z.string().min(1).max(100);
const isoDateTime = z.string().max(40);

export const DomainNumberSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);

/** "Target met?" for one indicator. null = not yet chosen. */
export const TARGET_MET_OPTIONS = [
  { id: "yes", label: "Yes" },
  { id: "partly", label: "Partly" },
  { id: "no", label: "No" },
  { id: "no_data", label: "No data" },
] as const;
const TargetMetSchema = z.enum(["yes", "partly", "no", "no_data"]);

/** GMEC "JENIS PEMANTAUAN". null = not yet chosen. */
const IndicatorTypeSchema = z.enum(["Indikator", "Pelaporan"]);

const ResponseSchema = z.enum(
  RESPONSE_OPTIONS.map((o) => o.id) as [string, ...string[]],
);

export const ProfileSchema = z.strictObject({
  programmeName: shortText,
  programmeOwner: shortText, // "Programme owner (division)"
  implementingAgency: shortText,
  objectives: longText,
  targetPopulation: longText,
  intendedOutcomes: longText,
  periodCovered: shortText,
  assessmentDate: shortText, // "" or a date as YYYY-MM-DD
  assessmentTeam: longText,
});

export const IndicatorSchema = z.strictObject({
  id: rowId,
  code: shortText,
  indicator: longText,
  level: shortText, // GMEC "PERINGKAT"
  gmecDimension: shortText, // GMEC "DIMENSI"
  type: IndicatorTypeSchema.nullable(),
  frequency: shortText,
  target: shortText,
  achievement: shortText,
  period: shortText,
  source: shortText,
  remarks: longText,
  domain: DomainNumberSchema.nullable(),
  /** True while the domain is only the app's suggestion (CSV import). */
  domainSuggested: z.boolean(),
  keyIndicator: z.boolean().nullable(),
  targetMet: TargetMetSchema.nullable(),
});

export const ExpenditureSchema = z.strictObject({
  id: rowId,
  year: shortText,
  budgetAllocated: shortText,
  actualSpending: shortText,
  opex: shortText, // "of which OPEX"
  capex: shortText, // "of which CAPEX"
  source: shortText,
  remarks: longText,
});

export const AnswerSchema = z.strictObject({
  response: ResponseSchema.nullable(), // null = unanswered
  evidence: longText,
  interpretation: longText,
  remarks: longText,
});

function domainSchema(questionIds: readonly string[]) {
  return z.strictObject({
    answers: z.strictObject(
      Object.fromEntries(questionIds.map((id) => [id, AnswerSchema])),
    ),
    challenges: longText,
    evidenceGaps: longText,
  });
}

export const DomainsSchema = z.strictObject(
  Object.fromEntries(
    DOMAINS.map((d) => [String(d.number), domainSchema(d.questions.map((q) => q.id))]),
  ),
);

export const DecisionSchema = z.strictObject({
  // null = no option chosen yet. The app never suggests one.
  option: z.enum(["continue", "improve", "redesign", "scale", "stop"]).nullable(),
  justification: longText,
  recommendations: z.array(longText).max(100),
  nextSteps: z
    .array(
      z.strictObject({
        id: rowId,
        action: longText,
        responsible: shortText,
        timeframe: shortText,
      }),
    )
    .max(100),
});

export const AssessmentSchema = z.strictObject({
  version: z.literal(SCHEMA_VERSION),
  /** Goes up by one on every save; used to spot changes from another tab. */
  revision: z.number().int().min(0),
  createdAt: isoDateTime,
  lastSavedAt: isoDateTime.nullable(),
  /** True when the record holds the made-up demo (shows the label prominently). */
  isDemo: z.boolean(),
  profile: ProfileSchema,
  indicators: z.array(IndicatorSchema).max(1000),
  expenditure: z.array(ExpenditureSchema).max(100),
  outcomeEvidence: longText,
  outcomeSource: shortText,
  domains: DomainsSchema,
  decision: DecisionSchema,
});

export type Assessment = z.infer<typeof AssessmentSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
export type Indicator = z.infer<typeof IndicatorSchema>;
export type Expenditure = z.infer<typeof ExpenditureSchema>;

/** A brand-new, empty assessment: every text blank, every choice null. */
export function createEmptyAssessment(now: Date): Assessment {
  const domains = Object.fromEntries(
    DOMAINS.map((d) => [
      String(d.number),
      {
        answers: Object.fromEntries(
          d.questions.map((q) => [
            q.id,
            { response: null, evidence: "", interpretation: "", remarks: "" },
          ]),
        ),
        challenges: "",
        evidenceGaps: "",
      },
    ]),
  );
  return {
    version: SCHEMA_VERSION,
    revision: 0,
    createdAt: now.toISOString(),
    lastSavedAt: null,
    isDemo: false,
    profile: {
      programmeName: "",
      programmeOwner: "",
      implementingAgency: "",
      objectives: "",
      targetPopulation: "",
      intendedOutcomes: "",
      periodCovered: "",
      assessmentDate: "",
      assessmentTeam: "",
    },
    indicators: [],
    expenditure: [],
    outcomeEvidence: "",
    outcomeSource: "",
    domains,
    decision: { option: null, justification: "", recommendations: [], nextSteps: [] },
  };
}
