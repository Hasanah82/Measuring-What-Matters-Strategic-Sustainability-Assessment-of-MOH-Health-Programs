# Architecture: Measuring What Matters (Version 1)

How the app in [BRIEF.md](./BRIEF.md) is built. One page, by design. If this file and the brief disagree, **the brief wins**.

## 1. What runs where

| Part | Runs on | Notes |
|---|---|---|
| All pages and logic | **The user's browser** | Next.js + TypeScript + Tailwind |
| Saved assessment | **The user's browser** (local storage) | Same browser and computer only |
| Hosting | **Vercel** | Serves the app; receives no assessment data |
| Server code | **Vercel (Next.js, Singapore)** | Builds pages only in V1; no route receives assessment data (see SYSTEM_DESIGN.md) |
| Database, login, AI, paid services | **None** | Out of scope (brief, section 3) |

## 2. Pages

| Page | Purpose | Brief |
|---|---|---|
| `/` Home | Start new, resume saved, load PeKa Sihat demo, reset; **download draft / open draft** | F7, F9 |
| `/profile` | Step 1: programme profile and existing data (indicators with their sustainability domain and "Target met?", expenditure per year, outcome data); **import indicators from a CSV file** | F1, F2, F10 |
| `/assessment/[1-5]` | Step 2: one page per domain; 3 guided questions, a response, evidence, interpretation, remarks; domain challenges and evidence gaps; the indicators linked to that domain, shown as evidence | F3, F4 |
| `/summary` | Step 3: strengths, concerns, evidence gaps, unanswered questions | F5 |
| `/decision` | Step 4: Continue / Improve / Redesign / Scale / Stop, justification, recommendations, next steps | F6 |
| `/report` | Print-friendly report → Print or Save as PDF | F8 |

A step bar on every page allows moving back and forth without losing inputs.

## 3. Data (one saved record)

One `Assessment` record, saved automatically after each change: **profile**, **existing data** (indicators, expenditure per year, outcome data), **5 domains** (responses with evidence and notes), and **decision**. It includes a `version` number so later versions can upgrade old saves safely. Entered figures (targets, achievements, money) are kept as text, exactly as typed, so nothing is calculated from them in V1 (later calculations: section 8).

**Indicator file (F10):** an indicator list can be imported from a CSV file in the GMEC column layout. Like a draft file, it is read in the browser only, checked before anything changes, and treated as untrusted. **PeKa Sihat only:** only rows at the PeKa Sihat level ("Peringkat"; "PeKa Sihat" or its former name "PeKa B40") are kept; company-level ("Syarikat") rows and other programmes are never imported. Each indicator's sustainability domain is suggested from its GMEC dimension, and the team can change it.

**Draft file (F9):** the same record can be downloaded as a small `.json` file and opened again. On opening, the app checks that the file is a valid assessment, shows the programme name and the date last saved, and asks before replacing the current draft. The file never leaves the user's computer unless they choose to send it.

The 5 domains and 15 questions live in **one settings file** (`framework.ts`), so the provisional questions can be changed in one place.

## 4. Summary rules (simple, visible, no scores)

| Response | Shown as |
|---|---|
| Supported by evidence | Strength |
| Partially supported | Area for attention |
| Not supported by evidence | Concern |
| Insufficient evidence | Evidence gap (a finding, **not** poor performance) |
| Not applicable | Listed separately |
| Not answered | Incomplete |

Counts per domain may be shown for transparency. **No sustainability score, rating or ranking, and no total, average or percentage of responses or "Target met?" results, anywhere.** (Programme performance calculations in a later version are a separate thing: section 8.)

**Indicator results ("Target met?")** are chosen by the assessment team for each indicator: Yes / Partly / No / No data. They are shown per indicator, and per domain as counts labelled "Number of indicators". "No data" is listed as an **evidence gap** (a finding, not poor performance). They are **never** added up into a total, percentage or score, within or across domains.

## 5. Outside services

| Service | Used for | When |
|---|---|---|
| GitHub | Code and history | Building |
| Vercel | Preview links and the live site | Building and running |

No keys or secrets are needed.

## 6. Decisions on brief items

1. **Who uses the app**
   - **Version 1 (now):** used by **Dr Hasanah and her M&E team**. Each team member runs assessments on their own computer, in joint sessions with programme owners, as stated in the brief.
   - **Team limit in V1:** each person's saved work stays on their own browser, so team members cannot see each other's drafts directly. Drafts are passed on as **draft files** (F9), with one person holding the live draft at a time; finished assessments are shared as **PDF reports**.
   - **Later version (planned, not V1):** the **programme owner becomes the primary user** and the M&E officer assists and reviews. This will need sign-in, roles and shared saving, which are out of scope for V1.
   - **What V1 does to prepare:** screen wording speaks to "the assessment team" rather than only "the M&E officer", and the single saved record (section 3) is easy to move to shared storage later.
2. **Save and resume:** saved automatically on the same browser. The **draft file** is the backup, and the **PDF report** is the final copy. This is accepted for V1.
3. **Demo data:** clearly made-up, rounded PeKa Sihat figures, labelled *"Illustrative, not official MOH data"*. Demo indicators are made up; the internal GMEC indicator file is never used as demo data or committed to the repository. Dr Hasanah will glance over them before the panel presentation.

## 7. Definition of done (every ticket)

- [ ] Does what the ticket says, and was seen working in the browser.
- [ ] Nothing listed as out of scope in the brief has crept in.
- [ ] **No numerical score or ranking** appears anywhere, including the report.
- [ ] Inputs survive a page refresh.
- [ ] Works on laptop and tablet; form fields are labelled; wording is plain.
- [ ] Automated tests cover the summary rules (main path plus one failure case).
- [ ] No real patient or confidential data, and no secrets in the code.
- [ ] Reviewed by a **different AI model**; every finding is fixed or answered.
- [ ] Built on a branch, checked on a Vercel **preview link**, then committed with a clear message.

## 8. Future calculations (not V1)

V1 stores and shows figures **exactly as entered** and calculates nothing from them. A later version may add approved programme performance and financial formulas (BRIEF.md section 9). The V1 design allows this without losing anything already saved.

**How it would be added (record version 2):**
- **Reported figures stay as they are.** The existing text fields (target, achievement, budget, spending, OPEX, CAPEX) are kept unchanged as the *reported* values.
- **New, separate number fields** are added beside them. For each indicator: numerator and denominator (each a number or empty, with its own reporting period and source), the unit (for example %, RM, count), and the formula it uses. For each expenditure year: number versions of the money figures. At programme level: a beneficiaries count per period (for cost per beneficiary).
- **Formulas live in one approved list in the code** (like `framework.ts`), each with a name, its inputs, its unit, a version and a note of Dr Hasanah's approval. Formulas are fixed code, never typed-in expressions, and never run with `eval` (the security policy forbids it anyway).
- **Calculated values are worked out when shown, not stored as if entered.** They are labelled "Calculated", with the formula and inputs used, and kept unrounded until display.
- **Missing data and zero denominators:** the result is "cannot be calculated" with the reason (for example "denominator is zero"). It is never shown as 0, 100% or infinity.
- **Periods and sources:** a calculation uses inputs from the same reporting period. If they differ, it is not calculated, or it is clearly flagged.
- **Kept apart from the assessment:** calculated values are evidence only. The summary rules, "Target met?", the five-domain responses and the decision never read them, and tests check this.

**Upgrading saved work:** the app gains an upgrade step from version 1 to 2. It adds the new fields **empty**, so nothing is guessed: "RM 1,200,000" is not turned into a number automatically. The team fills in numbers they confirm. The same upgrade applies to version 1 draft files (Ticket 10). It comes with automated tests: version 1 saves open correctly, nothing is lost, and every text figure is unchanged.
