# Measuring What Matters
### Strategic Sustainability Assessment of MOH Health Programmes

## 1. Purpose and Objective
Existing monitoring and evaluation (M&E) of Ministry of Health (MOH) programmes focuses largely on performance indicators, outputs and expenditure. However, these measures do not necessarily demonstrate whether intended health outcomes and programme benefits can be sustained over time.

Develop a simple web-based Minimum Viable Product (MVP) that combines existing programme performance data with guided qualitative assessment to support evidence-informed decisions on programme sustainability.

**Are we creating the right health value, for the right people, in a way that we can responsibly sustain?**

The toolkit complements existing M&E processes rather than introducing additional reporting requirements.

## 2. Target Users
- **Primary user — M&E Officer:** Reviews programme performance and facilitates sustainability assessments with programme owners.
- **Secondary user — Programme Owner:** Contributes programme evidence, operational insights and professional judgement.
- **Output recipient — MOH Decision-maker:** Uses consolidated findings to inform strategic programme decisions.

Use a joint assessment approach, with the M&E officer operating the application and facilitating discussion with the programme owner.

## 3. Scope
### In Scope — Version 1
- One demonstration programme: PeKa Sihat (formerly PeKa B40).
- **One assessment covers one programme: PeKa Sihat.** V1 works with PeKa Sihat indicators only.
- Programme profile and existing performance data input.
- Existing indicators entered by hand, or imported from a CSV file in the GMEC column layout (read in the browser only, never uploaded).
- Quantitative and qualitative assessment across five sustainability domains.
- Guided questions, supporting evidence, findings and evidence gaps.
- Consolidated assessment summary.
- Proposed management recommendations and next steps.
- Local saving of assessment progress.
- Download and open an assessment draft as a file, to back up or share within the M&E team.
- Print-friendly assessment report.

### Out of Scope — Version 1
- User authentication and role-based access.
- Centralised database and MOH system integration.
- Real-time programme monitoring.
- Patient-level or confidential data.
- Automated AI-generated analysis.
- Numerical sustainability scoring or programme ranking.
- Adding up indicator results ("Target met?") into a total, percentage, rating or score.
- Company-level indicators (GMEC level "Syarikat"). They are not part of a programme assessment.
- Other programmes (for example SPM, HSOP, SPIKPA), and assessing more than one programme in a single assessment.
- Multi-user collaboration.
- Full-scale action tracking and management system.

## 4. Functionality
- **F1. Programme Profile:** As an M&E officer, I want to enter programme information, objectives, target population and intended outcomes, so that the assessment has a clear context.
  - Fields: programme name, programme owner (division), implementing agency, objectives, target population, intended outcomes, period covered, assessment date, assessment team.
- **F2. Existing Programme Data:** As an M&E officer, I want to enter existing indicators, targets, achievements, expenditure and available outcome data, so that I can use existing evidence without duplicating reporting requirements.
  - **Indicators**, one row each: code, indicator, level (GMEC "Peringkat", for example PeKa Sihat), GMEC dimension, type (Indikator / Pelaporan), frequency, target, achievement, period, source, remarks, sustainability domain (one of the five in section 5), key indicator (yes/no), and **Target met?** (Yes / Partly / No / No data).
  - Targets and achievements are **text**, shown exactly as entered (for example "95-110%"). In V1 the app never calculates anything from them (see "Later versions (not V1)").
  - **Target met?** is chosen by the assessment team for each indicator. It is never added up into a total, percentage, rating or score. "No data" is an evidence gap, not poor performance.
  - **Expenditure**, one row per financial year or reporting period: financial year / reporting period, budget allocated, actual spending, of which OPEX, of which CAPEX, source, remarks. Figures are shown exactly as entered, with no calculations in V1.
- **F3. Guided Assessment:** As an M&E officer, I want to answer guided questions together with the programme owner, so that we can assess sustainability beyond conventional performance indicators.
  - Each domain's page shows the indicators linked to that domain as supporting evidence.
- **F4. Evidence and Gaps:** As an M&E officer, I want to document supporting evidence, findings, implementation challenges and missing information, so that sustainability concerns can be identified.
- **F5. Summary:** As an M&E officer, I want to consolidate findings across all five domains, so that I can communicate strengths, concerns and evidence gaps clearly.
  - Indicator results ("Target met?") are shown per indicator, and per domain as counts labelled as counts. There is no total, percentage or score across indicators or domains.
- **F6. Decision Support:** As an M&E officer, I want to record proposed recommendations, justification and next steps, so that findings can inform management decisions. Options: Continue, Improve, Redesign, Scale, Stop. The application does not replace professional judgement or authorised management decisions.
- **F7. Save and Resume:** As an M&E officer, I want to save and resume an assessment on the same browser, so that I do not lose progress.
- **F8. Report:** As an M&E officer, I want to print or save a consolidated report as a PDF using the browser, so that findings can be shared with programme owners and decision-makers.
- **F9. Draft File:** As an M&E officer, I want to download my assessment as a draft file and open it again later or on another computer, so that I can back up my work and share drafts with my M&E team. Only one person should work on the live draft at a time.
- **F10. Indicator Import:** As an M&E officer, I want to import an indicator list from a CSV file in the GMEC column layout, so that I do not have to retype existing indicators. The file is read in the browser only and never uploaded, and it is checked like a draft file before anything changes. Only rows at the PeKa Sihat level (GMEC "Peringkat"; written "PeKa Sihat" or its former name "PeKa B40") are imported. All other rows, including company-level ("Syarikat") rows and other programmes, are left out. The app suggests each indicator's sustainability domain from its GMEC dimension; the assessment team can change it.

## 5. Sustainability Assessment Framework
Use three provisional guided questions per domain.

### Domain 1: Sustained Outcomes
- Is there evidence that the programme achieves its intended outcomes?
- Are programme benefits and continuity of care sustained over time?
- Is the programme reaching its intended population equitably?

### Domain 2: Financial Sustainability
- Are programme costs affordable within available resources?
- Is there evidence that programme expenditure delivers intended value?
- Can the programme be supported financially over the longer term?

### Domain 3: Service Delivery and Capacity
- Can existing service delivery arrangements support intended outcomes?
- Is workforce and operational capacity sufficient?
- Can service delivery be sustained or expanded without compromising quality?

### Domain 4: Institutional and Stakeholder Support
- Are programme ownership and accountability clearly defined?
- Are governance and coordination arrangements adequate?
- Is there sufficient stakeholder commitment to sustain the programme?

### Domain 5: Data, Learning and Adaptation
- Is existing data sufficient to assess programme outcomes?
- Are monitoring and evaluation findings used to inform decisions?
- Can the programme adapt to emerging evidence and changing needs?

### Response Options
- Supported by evidence
- Partially supported
- Not supported by evidence
- Insufficient evidence
- Not applicable

Each response allows supporting evidence, interpretation and remarks. Missing evidence is an assessment finding, not automatically poor programme performance. Do not generate numerical sustainability scores.

## 6. User Flow
1. Programme Profile and Existing Data — Enter programme information and available performance evidence.
2. Sustainability Assessment — Complete guided questions across five domains.
3. Assessment Summary — Review consolidated findings, strengths, concerns and evidence gaps.
4. Decision and Recommendations — Record proposed management decisions, justification and next steps.

Allow backwards and forwards navigation without losing inputs.

## 7. Technical Requirements
- Language: TypeScript.
- Framework: Next.js.
- Styling: Tailwind CSS.
- Repository: GitHub.
- Deployment: Vercel.
- Storage: Browser local storage.
- Interface: English.
- Logic: Simple, transparent, rule-based logic.
- Design: Clean, professional, responsive and intuitive.
- No external database or paid AI API required.

Use illustrative, non-sensitive programme-level data only, labelled "Illustrative, not official MOH data".

Internal GMEC files (for example the GMEC indicator list) are never committed to the repository and never used as demo data. Demo data and test files use made-up indicators only.

## 8. Acceptance Criteria
- Users can enter and edit programme information and quantitative data.
- Users can import an indicator list from a CSV file in the GMEC column layout; the file is checked in the browser and never uploaded.
- Indicator results are shown per indicator and as per-domain counts only, with no total, percentage or score.
- Users can complete all five sustainability domains and document evidence and gaps.
- The application consolidates findings without generating a numerical sustainability score.
- Users can record a proposed management decision and justification.
- Assessment progress is retained when the browser is refreshed.
- A consolidated report can be printed or saved as PDF.
- An assessment draft can be downloaded as a file and opened again with all inputs restored.
- The application can be deployed and accessed through Vercel.

The priority is a functional end-to-end assessment workflow, not a full-scale enterprise system.

## 9. Later versions (not V1)

**Programme performance and financial calculations.** A later version may calculate programme measures from entered figures, for example:
- HS2 completion rate = HS2 / HS1 × 100;
- GP active participation rate;
- screening target achievement;
- budget utilisation;
- OPEX as a proportion of total expenditure;
- cost per beneficiary.

These are programme monitoring measures, **not** sustainability assessment scores. Each formula must be defined and approved by Dr Hasanah before it is built. Formulas are never invented (CLAUDE.md, house rule 5). Calculated values:
- are always shown as **calculated**, with their formula and inputs, next to the original reported figures, which are kept exactly as entered;
- show "cannot be calculated" with a reason when data is missing or a denominator is zero;
- **never** set an assessment response, a summary grouping, "Target met?" or a recommendation.

This needs a new saved-record version (version 2), which upgrades version 1 saves automatically. See ARCHITECTURE.md, "Future calculations". **None of this is in V1.**
