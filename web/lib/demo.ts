import { createEmptyAssessment, type Assessment, type Indicator } from "./assessment";
import type { ResponseId } from "./framework";

/**
 * The PeKa Sihat demo (TICKETS.md, Ticket 6). EVERYTHING HERE IS FICTIONAL.
 * Content approved by Dr Hasanah. It is not based on any GMEC document,
 * working figure, indicator wording or official finding. Do not replace
 * it with real data (CLAUDE.md, house rule 5).
 *
 * Storyline: satisfactory screening reach and finance, but low follow-up
 * after screening, incomplete referrals, rising GP withdrawal and
 * evidence gaps. The proposed decision (Improve) is the fictional
 * assessment team's judgement, written here as demo content; the app
 * never chooses or suggests a decision.
 */

export const DEMO_BANNER = "Demo: made-up PeKa Sihat example. Illustrative, not official MOH data.";

const FIN = "Demo finance report (fictional)";
const REG = "Demo provider register (fictional)";

function indicator(i: Omit<Indicator, "level" | "domainSuggested"> & { domainSuggested?: boolean }): Indicator {
  return { level: "PeKa Sihat", domainSuggested: false, ...i };
}

const INDICATORS: Indicator[] = [
  indicator({ id: "demo-ind-01", code: "DEMO-01", indicator: "Eligible adults screened in the year", gmecDimension: "2. Operasi Dalaman", type: "Indikator", frequency: "Annual", target: "100,000 adults", achievement: "104,000 adults", period: "2025", source: "Demo programme monitoring report (fictional)", remarks: "", domain: 3, keyIndicator: true, targetMet: "yes" }),
  indicator({ id: "demo-ind-02", code: "DEMO-02", indicator: "Participants satisfied with screening services", gmecDimension: "4. Pelanggan", type: "Indikator", frequency: "Annual", target: "≥ 80% satisfied", achievement: "No survey carried out in 2025", period: "2025", source: "Demo participant survey (not conducted)", remarks: "", domain: 5, keyIndicator: false, targetMet: "no_data" }),
  indicator({ id: "demo-ind-03", code: "DEMO-03", indicator: "People with an abnormal result who attend a follow-up visit within 3 months", gmecDimension: "2. Operasi Dalaman", type: "Indikator", frequency: "Quarterly", target: "70%", achievement: "45%", period: "2025", source: "Demo district follow-up review (fictional)", remarks: "", domain: 1, keyIndicator: true, targetMet: "no" }),
  indicator({ id: "demo-ind-04", code: "DEMO-04", indicator: "Referrals to a specialist clinic that are completed", gmecDimension: "2. Operasi Dalaman", type: "Indikator", frequency: "Quarterly", target: "80%", achievement: "60%", period: "2025", source: "Demo referral records (fictional)", remarks: "", domain: 1, keyIndicator: true, targetMet: "partly" }),
  indicator({ id: "demo-ind-05", code: "DEMO-05", indicator: "Reported budget utilisation", gmecDimension: "1. Kewangan", type: "Indikator", frequency: "Annual", target: "90–100%", achievement: "96%", period: "2025", source: FIN, remarks: "", domain: 2, keyIndicator: true, targetMet: "yes" }),
  indicator({ id: "demo-ind-06", code: "DEMO-06", indicator: "Claims from GP clinics paid within 30 days", gmecDimension: "1. Kewangan", type: "Indikator", frequency: "Quarterly", target: "≥ 90%", achievement: "92%", period: "2025", source: FIN, remarks: "Imported from the demo CSV; the domain is still the app's suggestion.", domain: 2, domainSuggested: true, keyIndicator: null, targetMet: null }),
  indicator({ id: "demo-ind-07", code: "DEMO-07", indicator: "Participating GP clinics that are active", gmecDimension: "6. Kapasiti Organisasi", type: "Indikator", frequency: "Annual", target: "500 clinics", achievement: "430 clinics", period: "2025", source: REG, remarks: "", domain: 3, keyIndicator: false, targetMet: "partly" }),
  indicator({ id: "demo-ind-08", code: "DEMO-08", indicator: "GP clinics that withdrew from the programme", gmecDimension: "4. Pelanggan", type: "Pelaporan", frequency: "Annual", target: "", achievement: "35 clinics (15 in the previous year)", period: "2025", source: REG, remarks: "Reporting only; no target set.", domain: 4, keyIndicator: false, targetMet: null }),
  indicator({ id: "demo-ind-09", code: "DEMO-09", indicator: "Coordination meetings held with state teams", gmecDimension: "3. Tatakelola", type: "Indikator", frequency: "Annual", target: "4 meetings", achievement: "4 meetings", period: "2025", source: "Demo meeting records (fictional)", remarks: "", domain: 4, keyIndicator: false, targetMet: "yes" }),
  indicator({ id: "demo-ind-10", code: "DEMO-10", indicator: "Screening results entered in the monitoring system within 14 days", gmecDimension: "5. Inovasi & Pembelajaran", type: "Indikator", frequency: "Quarterly", target: "95%", achievement: "", period: "2025", source: "Not yet available", remarks: "Data entry stopped during a system change in 2025.", domain: 5, keyIndicator: true, targetMet: "no_data" }),
];

type A = { response: ResponseId | null; evidence: string; interpretation: string; remarks?: string };
const ANSWERS: Record<string, A> = {
  "1.1": { response: "partial", evidence: "Screening reach met (DEMO-01). Only 45% of people with abnormal results had follow-up within 3 months against a 70% target (DEMO-03). Demo district review.", interpretation: "Conditions are being found, but the intended outcome (follow-up care) is reached for fewer than half of those who need it." },
  "1.2": { response: "not_supported", evidence: "Referral completion 60% against 80% (DEMO-04); low follow-up (DEMO-03); the district review cites travel distance and unclear referral instructions.", interpretation: "Continuity of care breaks down after screening; benefits are unlikely to be sustained without a stronger referral pathway." },
  "1.3": { response: "insufficient", evidence: "Reach is reported only as a national total (DEMO-01); no breakdown by district, sex or income group.", interpretation: "Equity cannot be judged. This is an evidence gap, not a sign of poor performance." },
  "2.1": { response: "supported", evidence: "Spending stayed within the allocation in 2023–2025 (expenditure table); reported utilisation 96% in 2025 (DEMO-05); GP claims paid on time (DEMO-06).", interpretation: "Current costs are managed within the allocation." },
  "2.2": { response: "partial", evidence: "Spending delivers screening as planned (DEMO-01), but follow-up is low (DEMO-03, DEMO-04).", interpretation: "Money buys screening, but much of the value depends on follow-up care, which is weak." },
  "2.3": { response: "insufficient", evidence: "No multi-year funding commitment was available to the team.", interpretation: "Long-term financing cannot be judged from the evidence available." },
  "3.1": { response: "partial", evidence: "Screening delivery works at scale (DEMO-01); referral pathway gaps (DEMO-04); demo district review.", interpretation: "Delivery supports screening but not yet the follow-up needed for outcomes." },
  "3.2": { response: "partial", evidence: "430 of 500 planned GP clinics active (DEMO-07); withdrawals rising (DEMO-08).", interpretation: "Capacity is adequate today but at risk if GP withdrawals continue." },
  "3.3": { response: "not_applicable", evidence: "Team discussion.", interpretation: "", remarks: "In this fictional example, the team agreed that expansion is not being considered in this cycle; keeping current delivery going is covered under 3.1 and 3.2." },
  "4.1": { response: "supported", evidence: "Programme owner and roles defined in the profile; regular coordination meetings (DEMO-09).", interpretation: "Ownership is clear." },
  "4.2": { response: "partial", evidence: "All planned coordination meetings held (DEMO-09); no agreed arrangement between screening sites and referral clinics.", interpretation: "Coordination works within the programme but not across the referral pathway." },
  "4.3": { response: "not_supported", evidence: "GP withdrawals rose from 15 to 35 clinics (DEMO-08); active clinics below plan (DEMO-07).", interpretation: "Commitment from GP providers is weakening." },
  "5.1": { response: "insufficient", evidence: "No data on timely result entry (DEMO-10); no satisfaction survey in 2025 (DEMO-02); no routine outcome data (outcome data section).", interpretation: "The data needed to assess outcomes is not yet available. This is an evidence gap, not poor performance." },
  "5.2": { response: "partial", evidence: "Coordination meetings review screening numbers (DEMO-09); follow-up findings from the district review not yet discussed.", interpretation: "Activity data is used; outcome-related findings are not yet used." },
  "5.3": { response: null, evidence: "", interpretation: "", remarks: "To be discussed with the programme owner at the next session." },
};

const DOMAIN_FINDINGS: Record<string, { challenges: string; evidenceGaps: string }> = {
  "1": { challenges: "Participants with abnormal results must travel to a separate clinic; referral letters are not always explained.", evidenceGaps: "No routine outcome data after screening; no breakdown of reach by district or population group." },
  "2": { challenges: "Most spending is OPEX for screening; little is set aside for follow-up support.", evidenceGaps: "No multi-year funding plan; no information on the cost of follow-up care." },
  "3": { challenges: "GP clinics report administrative burden; some have left the programme.", evidenceGaps: "Reasons for GP withdrawal not systematically recorded." },
  "4": { challenges: "No forum for GP clinics to raise concerns.", evidenceGaps: "No survey of GP clinic views." },
  "5": { challenges: "A monitoring system change in 2025 interrupted data entry.", evidenceGaps: "No timely result-entry data, no participant survey, no routine outcome data." },
};

/** A complete, fictional PeKa Sihat assessment, marked as demo. */
export function createDemoAssessment(now: Date, makeId: () => string): Assessment {
  const a = createEmptyAssessment(now, makeId);
  a.isDemo = true;
  a.profile = {
    programmeName: "PeKa Sihat (demo)",
    programmeOwner: "Demo Division for Health Screening (fictional)",
    implementingAgency: "Demo Health Services Agency (fictional)",
    objectives: "To find common non-communicable conditions early in adults from lower-income households, and to make sure people with abnormal results receive follow-up care. (Fictional.)",
    targetPopulation: "Adults aged 40 and above from lower-income households in the demo districts. (Fictional.)",
    intendedOutcomes: "Conditions found earlier; people with abnormal results reach follow-up care within three months; fewer late complications over time. (Fictional.)",
    periodCovered: "2023 to 2025",
    assessmentDate: "2026-06-15",
    assessmentTeam: "M&E officer (facilitator); programme manager; finance officer; state programme coordinator",
  };
  a.indicators = structuredClone(INDICATORS);
  a.expenditure = [
    { id: "demo-exp-2023", year: "2023", budgetAllocated: "RM 10,000,000", actualSpending: "RM 9,200,000", opex: "RM 8,700,000", capex: "RM 500,000", source: FIN, remarks: "" },
    { id: "demo-exp-2024", year: "2024", budgetAllocated: "RM 10,000,000", actualSpending: "RM 9,600,000", opex: "RM 9,100,000", capex: "RM 500,000", source: FIN, remarks: "" },
    { id: "demo-exp-2025", year: "2025", budgetAllocated: "RM 12,000,000", actualSpending: "RM 11,500,000", opex: "RM 11,300,000", capex: "RM 200,000", source: FIN, remarks: "Allocation increased to expand screening" },
  ];
  a.outcomeEvidence =
    "No routine data on health results after screening is available. A small fictional review in two demo districts (2025) found that fewer than half of people with abnormal results attended a follow-up visit within three months, and that the main reasons given were travel distance and unclear referral instructions.";
  a.outcomeSource = "Demo district follow-up review, 2025 (fictional)";
  for (const [qid, ans] of Object.entries(ANSWERS)) {
    const d = qid.split(".")[0];
    a.domains[d].answers[qid] = { response: ans.response, evidence: ans.evidence, interpretation: ans.interpretation, remarks: ans.remarks ?? "" };
  }
  for (const [d, f] of Object.entries(DOMAIN_FINDINGS)) {
    a.domains[d].challenges = f.challenges;
    a.domains[d].evidenceGaps = f.evidenceGaps;
  }
  a.decision = {
    option: "improve",
    justification:
      "Screening reach and financial management are satisfactory, but the programme's intended outcome, follow-up care for people with abnormal results, is reached for fewer than half of them, referral completion is below target, and GP participation is declining. Key outcome and equity data is missing. The programme's purpose remains relevant, so the team proposes improving the follow-up pathway and the evidence base rather than redesigning or stopping it.",
    recommendations: [
      "Establish routine quarterly reporting of follow-up and referral completion after screening (DEMO-03, DEMO-04), replacing reliance on ad hoc district reviews.",
      "Agree a clear referral pathway between screening sites and referral clinics, with simple instructions for participants.",
      "Find out why GP clinics are leaving and reduce their administrative burden.",
      "Restore timely entry of screening results and carry out the participant survey.",
      "Report reach by district and population group, so equity can be assessed.",
    ],
    nextSteps: [
      { id: "demo-step-1", action: "Set up routine quarterly reporting of follow-up and referral completion, replacing the ad hoc district review", responsible: "M&E officer", timeframe: "Next quarter" },
      { id: "demo-step-2", action: "Draft a referral pathway agreement with two pilot districts", responsible: "Programme manager", timeframe: "Within 6 months" },
      { id: "demo-step-3", action: "Run a short survey of GP clinics on reasons for withdrawal", responsible: "State programme coordinator", timeframe: "Within 3 months" },
      { id: "demo-step-4", action: "Restore result entry in the monitoring system", responsible: "Programme manager with the data team", timeframe: "Within 3 months" },
    ],
  };
  return a;
}
