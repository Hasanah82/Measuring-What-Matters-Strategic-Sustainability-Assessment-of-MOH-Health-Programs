# Tickets: Measuring What Matters (Version 1)

The V1 app from [BRIEF.md](./BRIEF.md), split into small tickets (course book 4.6). They follow [ARCHITECTURE.md](./ARCHITECTURE.md), [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md) and the house rules in [CLAUDE.md](./CLAUDE.md). If they disagree, **the brief wins**.

> **Status:** Ticket 1 done and merged. Plan updated with Dr Hasanah's Ticket 2 answers (indicators, expenditure, CSV import); the new Ticket 4 means later tickets are renumbered, and go-live is now Ticket 12.

## How the tickets work

- **One ticket at a time, in order.** The app works after every ticket and adds one visible piece.
- **Each ticket has its own branch** (for example `ticket/02-profile`), small commits, a Vercel preview and Dr Hasanah's approval before merging to `main` (house rule 6).
- **Every ticket must also meet the Definition of Done** in ARCHITECTURE.md section 7, which is not repeated below: seen working, nothing out of scope, no score anywhere, inputs survive a refresh, works on laptop and tablet, no real data, reviewed by a different AI model, checked on a preview link.
- **"How you'll check it"** lists a few clicks for Dr Hasanah to try on the preview before approving.
- **Risk levels:** Low = easy to fix if wrong. Medium = could cause rework. High = touches a safety rule (no scores, data stays on the computer, untrusted files).
- **Internal files:** the GMEC indicator file is internal. It is never committed to the repository, never used as demo data and never used as a test file. Demo data and tests use made-up indicators only.

## Decisions and open questions

1. **Previews use a second Vercel project** (`mwm_v1_web`) pointing at the `web/` folder. The live project and link keep showing the prototype until Ticket 12. *Done in Ticket 1.*
2. **Label wording:** "Illustrative, not official MOH data", everywhere. *Decided.*
3. **Field lists:** the profile, indicator and expenditure fields in Tickets 2 and 3 are confirmed by Dr Hasanah. They can still be changed before Ticket 12 at little cost (the saved record has a version number). The next-step fields in Ticket 8 are still to confirm.
5. **Calculations:** none in V1. Approved programme performance and financial formulas may come in a later version (BRIEF.md section 9, ARCHITECTURE.md section 8). No V1 ticket adds numerator, denominator, unit or formula fields.
6. **Level ("Peringkat"):** confirmed by Dr Hasanah as the programme or company the indicator belongs to. Manually added indicators leave it blank. Ticket 4 keeps only PeKa Sihat / PeKa B40 rows. *Decided.*
4. **CSV layout for Ticket 4:** column headings, level spellings, GMEC dimensions and their suggested domains were supplied by Dr Hasanah (headings and spellings only, not the internal file). They are listed in Ticket 4. *Decided.*

## Overview

| # | Ticket | Brief | Risk |
|---|---|---|---|
| 1 | Empty shell | — | Medium (done) |
| 2 | Saved record, Home and Programme profile | F1, F7 | Medium |
| 3 | Existing programme data: indicators and expenditure | F2 | Medium |
| 4 | Import indicators from a CSV file | F10 | **High** |
| 5 | Assessment pages (five domains) | F3, F4 | Medium |
| 6 | PeKa Sihat demo data | — | Medium |
| 7 | Summary rules and Summary page | F5 | **High** |
| 8 | Decision and recommendations | F6 | Medium |
| 9 | Print-friendly report | F8 | Medium |
| 10 | Draft file: download and open | F9 | **High** |
| 11 | Polish and full check | All | Low |
| 12 | Go live | — | Medium |

---

## Ticket 1: Empty shell

> **Status: done.** Merged into `main` after the preview check and an independent review (pull request #1).

**Outcome:** A real Next.js app in the `web/` folder, on its own preview link, showing the six pages as empty placeholders with a working step bar. Nothing is saved yet.

**Acceptance criteria**
- `web/` contains a Next.js app with TypeScript and Tailwind CSS. `/prototype` is untouched.
- Pages exist for `/`, `/profile`, `/assessment/1` to `/assessment/5`, `/summary`, `/decision` and `/report`. Each shows its title and "Coming soon".
- The step bar (Profile → Assessment → Summary → Decision) appears on every page, and every link works.
- The "Illustrative, not official MOH data" label is visible on every page.
- A Content Security Policy header lets the app contact **only its own website**: no outside addresses, analytics, fonts or scripts. Its exact settings are explained to Dr Hasanah.
- Fonts are system fonts or bundled into the app. Nothing is loaded from outside.
- `vercel.json` sets the server region to Singapore (`sin1`).
- Vitest is set up, and `npm test` runs and passes (one simple placeholder test).
- A second Vercel project (Root Directory `web`) gives a preview link for each branch. Dr Hasanah sets this up in Vercel, following step-by-step instructions.

**Out of scope:** Any form, saving, data or real page content.

**Data touched:** None.

**Risk: Medium.** Next.js needs some small scripts inside the page to work, and a strict Content Security Policy can block them and break the app. *Control:* check the preview in the browser's developer console for blocked items, and explain any setting that has to be relaxed. The rule that matters most, that the app can only contact its own website, is never relaxed.

**How you'll check it:** Open the preview link. Click through every step. Confirm the illustrative label is on each page. Confirm the old live link still shows the prototype.

---

## Ticket 2: Saved record, Home and Programme profile

**Outcome:** Dr Hasanah can start an assessment, fill in the programme profile, refresh or close the browser, and find her work still there.

**Acceptance criteria**
- One `Assessment` record is defined with **every field V1 will need**, plus a `version` number and a "last saved" date. Defining it all now means later tickets add screens without changing saved work. It includes:
  - **profile** (the fields below);
  - **indicators** (all the fields in Ticket 3, including sustainability domain, key indicator and "Target met?");
  - **expenditure** rows (Ticket 3) and outcome data;
  - the **five domains** (responses, evidence and notes);
  - the **decision**.
- All entered figures (targets, achievements, money) are stored **as text, exactly as typed**, so nothing can be calculated from them.
- `framework.ts` holds the five domains and fifteen guided questions, copied word for word from BRIEF.md section 5.
- A shape check (Zod) confirms the saved record is valid when the app loads it.
- **Home:** *Start new assessment*, *Resume* (showing programme name and date last saved), and *Reset* (asks "Are you sure?" first).
- Home shows a short notice: do not enter patient-level or confidential data. It also states the honest limits from SYSTEM_DESIGN.md section 5 (same browser profile, clearing browser data deletes the work).
- **Profile page (F1)** fields (confirmed): programme name (for example PeKa Sihat), programme owner (division), implementing agency, objectives, target population, intended outcomes, period covered, assessment date, assessment team.
- Every change is saved automatically. A small "Saved" indicator shows this.
- If the saved record is damaged or browser storage is blocked, the app shows a plain message and does not crash or wipe anything silently.
- Tests: save and load return the same record (including indicators and expenditure); a damaged record is caught; "Target met?" and sustainability domain only accept their listed values.

**Out of scope:** Existing data, domain questions, demo data, draft files.

**Data touched:** The whole `Assessment` record is created; only the **profile** part is filled in. Indicators and expenditure start empty. Stored in the browser's local storage only.

**Risk: Medium.** If the record shape is wrong, later tickets need rework. *Control:* Dr Hasanah reviews the field list before this ticket is built. A second risk is a "flash" or error because the server cannot see local storage. *Control:* the saved record is read only once the page is open in the browser.

**How you'll check it:** Start new. Type a programme name and objectives. Refresh: still there. Close the tab and reopen: Home offers *Resume*. Press *Reset*: it asks first, then clears.

---

## Ticket 3: Existing programme data: indicators and expenditure

**Outcome:** The team can record the programme's existing evidence (indicators, expenditure and outcome data) on the Profile step, without re-entering anything as new reporting, and link each indicator to a sustainability domain.

**Acceptance criteria**
- **Indicators table:** add, edit and remove rows. Fields (confirmed):
  - code, indicator, **level** (GMEC "Peringkat"; left blank for manually added indicators, pending clarification), GMEC dimension, type (*Indikator* / *Pelaporan*), frequency, target, achievement, period, source, remarks;
  - **sustainability domain**: one of the five domains (or not yet chosen);
  - **key indicator**: yes / no;
  - **Target met?**: Yes / Partly / No / No data (or not yet chosen). Chosen by the assessment team; the app never works it out.
- Target and achievement are **free text** (for example "95-110%"), shown exactly as entered.
- **Target met?** is shown **per indicator only** on this page. Nothing is added up. "No data" is described on screen as an evidence gap, not poor performance.
- **Indicator layout:** a compact list (code, indicator, sustainability domain, key indicator, "Target met?"), opening one indicator at a time to edit all its fields; one card per indicator on narrow screens.
- **Expenditure table:** one row per financial year or reporting period. Fields (confirmed): **"Financial year / Reporting period"** (free text, for example "2024" or "2024/2025"), budget allocated, actual spending, of which OPEX, of which CAPEX, source, remarks. Figures are shown exactly as entered; nothing is calculated (no totals, differences or percentages) in V1.
- **Outcome data:** a free-text box for available outcome evidence and its source.
- Removing a row asks first.
- Everything is auto-saved and survives a refresh.
- The tables are usable at tablet size (for example, one card per row on narrow screens).
- Tests: indicator and expenditure rows save and load unchanged; text such as "95-110%" is kept exactly.

**Out of scope:** CSV import (Ticket 4), calculated percentages or totals, numerator / denominator / unit / formula fields (a later version: ARCHITECTURE.md section 8), charts, links to MOH systems, and any official GMEC indicator list or formula.

**Data touched:** The **indicators**, **expenditure** and **outcome data** parts of the record.

**Risk: Medium.** The indicator table has many fields and could be hard to use, especially on a tablet. *Control:* checked at tablet size; long fields such as remarks are folded away until needed. *Second risk:* "Target met?" could start to look like a score. *Control:* no totals or percentages anywhere; tests in Ticket 7.

**How you'll check it:** Add two made-up indicators (one key indicator, one with "No data") and two expenditure years. Edit one, remove one. Refresh: everything is as you left it. Check that nothing is added up.

---

## Ticket 4: Import indicators from a CSV file

**Outcome:** The team can bring in an indicator list from a CSV file in the GMEC column layout instead of retyping it. The file is read on the computer only.

**The GMEC CSV layout** (supplied and confirmed by Dr Hasanah; headings and spellings only). The **heading row is the first line**:

| Column heading, in order | Goes into the indicator field |
|---|---|
| `DIMENSI` | GMEC dimension |
| `PERINGKAT` | level |
| `CODE` | code |
| `INDIKATOR/PELAPORAN` | indicator |
| `FREKUENSI PELAPORAN` | frequency |
| `JENIS PEMANTAUAN` | type: "Indikator" or "Pelaporan" |
| `SASARAN` | target (text, exactly as written) |

The other indicator fields (achievement, period, source, remarks, key indicator, "Target met?") are not in the file and start empty for the team to fill in.

**Suggested sustainability domain, from `DIMENSI`:**

| GMEC dimension | Suggested domain |
|---|---|
| 1. Kewangan | Financial Sustainability |
| 2. Operasi Dalaman | Service Delivery and Capacity |
| 3. Tatakelola | Institutional and Stakeholder Support |
| 4. Pelanggan | No suggestion (the team chooses) |
| 5. Inovasi & Pembelajaran | No suggestion (the team chooses) |
| 6. Kapasiti Organisasi | Service Delivery and Capacity |

**Matching rule:** level and dimension values match with or without the leading number (for example "2. "), extra spaces or capitals. The stored values are not changed. Domain suggestions are a starting point only, subject to the assessment team's professional judgement; indicators do not need to cover all five domains.

**What the real file looks like** (checked by Dr Hasanah; the file itself is never used): about 95 non-empty rows across all levels, saved as CSV UTF-8; targets are text such as "3%", "0", "<=5%", ">=85%", "≥ 80% skor kepuasan"; ≥, ≤ and curly quotes; many trailing empty columns; many comma-only lines at the end; some cells contain line breaks and commas inside quotes; codes can repeat.

**Acceptance criteria**
- *Import indicators from CSV* on the Profile step reads a chosen file **in the browser only**. Nothing is uploaded.
- Before anything changes, the file is checked (like the draft file in Ticket 10):
  - 1 MB or smaller, and no more than **500 non-empty rows** (comma-only empty lines are skipped and not counted);
  - readable text in CSV form. Excel's **"CSV UTF-8"** format is expected (with or without the "BOM" mark Excel adds). If the text looks garbled (for example the file was saved in another CSV format), a plain message asks the user to save it again as "CSV UTF-8";
  - read with a small CSV reader written for the app: quoted cells may contain commas, line breaks and doubled quotes (""); Windows (CRLF) and plain line endings both work; spaces at the start and end of each cell are trimmed, inner spaces kept;
  - the heading row matches the seven GMEC column headings above, in order. **Extra empty columns on the right are ignored**;
  - in the rows that are kept, `JENIS PEMANTAUAN` is "Indikator" or "Pelaporan" (capitals and spaces ignored);
  - in the rows that are kept, the indicator name (`INDIKATOR/PELAPORAN`) is not empty;
  - no kept value is longer than the record's limit (500 characters, or 20,000 for the indicator name). A value that is too long rejects the file, naming the row and column; **nothing is ever shortened**;
  - each row passes a shape check (Zod), and so does the whole assessment as it would be after the import. **If anything fails, all existing data is kept.**
- If a check fails, a plain message explains why (for example "Row 12: the indicator name is missing"), and the current work is untouched.
- If the file passes, the app shows how many indicators were found and asks before **replacing** the current indicator list. The question says plainly that **all current indicators are replaced**, including manual entries and their remarks, domains, key indicator choices and "Target met?" answers, and that the programme profile, expenditure and outcome evidence do not change.
- If the indicator list changes, or this tab loses editing permission, after the question appears, the question is cancelled and nothing is replaced.
- Only the indicator list changes: profile, expenditure, outcome evidence, domain answers and the decision are untouched.
- **PeKa Sihat only:** only rows whose level (`PERINGKAT`) is **PeKa Sihat or PeKa B40** (its former name) are kept, with or without the leading number (the current GMEC file writes "2. PeKa B40"), extra spaces or capitals. Every other row, including company-level ("Syarikat") rows and other programmes such as SPM, HSOP or SPIKPA, is left out and not checked further. There is no choice to make. If the file has no PeKa Sihat rows, a plain message says so and nothing changes.
- **Indicator codes do not have to be unique.** Rows with the same code are all kept.
- The confirmation shows, for example: "24 PeKa Sihat indicators found. 31 rows for other levels were left out."
- Each indicator's **sustainability domain is suggested** from its GMEC dimension and marked "suggested". The team can change it. An unknown dimension leaves the domain blank and flagged "choose a domain".
- **Target met?** is not imported; the team chooses it (it starts as "not yet chosen").
- The file is treated as data only: never run, never shown as raw HTML.
- Automated tests (house rule 7), using **made-up CSV files only**:
  - Main path: a valid file is accepted and every field is kept exactly.
  - Wrong headings, too large, too many rows, not CSV, and a bad row are each rejected with a clear message.
  - Domain suggestions follow the agreed list; an unknown dimension gives no suggestion.
  - Rows for "2. PeKa B40", "PeKa B40", "PeKa Sihat" and spelling variants (spaces, capitals, with or without the number) are kept; "Syarikat" and other programmes are never imported; a file with no PeKa Sihat rows is rejected with a clear message.
  - Each of the six GMEC dimensions gives the agreed suggestion (or none), with or without its number.
  - Repeated codes are accepted; extra empty columns on the right are ignored; an "Indikator" or "Pelaporan" value is required in kept rows.
  - The CSV reader handles quoted commas, line breaks, doubled quotes, CRLF line endings, the BOM, trailing empty columns and comma-only lines; made-up sample files copy these features of the real file.
  - Too-long values and missing indicator names are rejected with the row named; existing data is unchanged after every failure.
  - A file that is not valid UTF-8 (garbled text) is rejected with the "save as CSV UTF-8" message.

**Out of scope:** Excel (.xlsx) files (save as CSV first), other programmes and company-level ("Syarikat") indicators, merging with or updating an existing list row by row, importing expenditure, exporting to CSV, and storing the GMEC file anywhere.

**Data touched:** The **indicators** part of the record is **replaced**, only after the user confirms.

**Risk: High.** The file comes from outside and could be damaged, very large or deliberately harmful; and the real GMEC file is internal. *Control:* the checks above, data-only handling, a test for each failure, the different-AI-model review, made-up test files only, and a repository rule that blocks CSV and Excel files from being committed (except made-up test files).

**How you'll check it:** Import the made-up sample CSV, which mixes "2. PeKa B40", another programme and "Syarikat" rows. Only the PeKa Sihat indicators appear, with suggested domains; the other rows are reported as left out. Change one domain. Try a photo or a text file: a clear message appears and nothing changes. If you wish, try your real GMEC file on the preview: it stays in your browser and is not uploaded.

**Status: done** after one independent review (approved for V1: no must-fix).

**Future improvements (not required for V1; from the Ticket 4 review):**
1. Stricter handling of malformed CSV quotations (for example a quote in the middle of an unquoted cell, or text after a closing quote).
2. An explicit error message if the browser fails to read the chosen file.
3. Separate normalisation for checking the monitoring type (JENIS PEMANTAUAN), instead of reusing the level/dimension matching.
4. Clearer wording in the import question that replacing the indicator list cannot be undone.

---

## Ticket 5: Assessment pages (five domains)

**Outcome:** The team can work through all five domains, one page each, answering the guided questions and recording evidence, findings and gaps.

**Acceptance criteria**
- `/assessment/1` to `/assessment/5` are built from `framework.ts`, so changing a question in that one file changes the app.
- For each question: one response from the five options in BRIEF.md (or left unanswered), plus *supporting evidence*, *interpretation* and *remarks*.
  - **Decided:** the response is chosen with **radio buttons**, all five options visible, nothing pre-selected, and a *Clear answer* button. *Supporting evidence* and *Interpretation* are always open; *Remarks* can be folded away.
- For each domain: *implementation challenges* and *evidence gaps / missing information*.
- Each domain page shows the **indicators linked to that domain**, **at the top of the page**, as supporting evidence (read-only here; edited on the Profile step). They are a **starting point, not the only evidence**: the team records evidence from any relevant source in *Supporting evidence*, and indicators **never decide** a response. Indicators whose domain is still a suggestion are marked as suggested until the team reviews them. Fields shown: code, indicator, target, achievement, period, source, "Target met?", with key indicators marked. Indicators with "No data" are shown as evidence gaps, not poor performance.
- *Previous* and *Next* buttons move between domains. Nothing typed is lost when moving back and forth.
- The domain buttons show each domain's progress as "x of 3 questions answered": a progress count for **completion tracking only**, labelled as a count, not a measure of sustainability performance. "Not applicable" counts as answered. No total across domains.
- The five domains, 15 guided questions and five response options are exactly those in BRIEF.md section 5 (from `framework.ts`).
- A page number outside 1–5 shows a friendly "Page not found".

**Out of scope:** Summary, any grouping or count across domains, adding or editing questions in the app, editing indicators on this page, file attachments.

**Data touched:** The **domains** part of the record. **Reads** the indicators.

**Risk: Medium.** The pages hold a lot of text, so they could feel long or lose typing. *Control:* auto-save after each change, and check typing and navigation at tablet size.

**How you'll check it:** Answer two questions in Domain 1 with notes. Go to Domain 3, then back to Domain 1: everything is there. Refresh: still there. Check that an indicator linked to Domain 1 appears on the Domain 1 page only.

---

## Ticket 6: PeKa Sihat demo data

**Outcome:** One click loads a complete, clearly made-up PeKa Sihat example, for demonstrations, training and testing the next tickets.

**Acceptance criteria**
- Home has *Load PeKa Sihat demo*. If there is current work, it asks before replacing it.
- The demo fills the profile, indicators, expenditure, outcome data, all five domains and a sample decision. Between them, the responses use **all five response options** and leave at least one question unanswered, so the summary can be tested properly.
- Demo **indicators are made up** (for example codes like "DEMO-01"), all at level "PeKa Sihat", cover every domain, include key and non-key indicators, and use all four "Target met?" values, including "No data".
- Figures are **round and made up**, not taken from the GMEC report, the GMEC indicator file or any internal document.
- The illustrative label is shown prominently while demo data is loaded.
- A test confirms the demo record passes the shape check.
- **Decided (demo content approved by Dr Hasanah):** English text, with GMEC classification labels kept in Malay; 10 indicators (DEMO-01 to DEMO-10), at least two per domain; 3 years of round, invented expenditure. Storyline: satisfactory screening reach and finance, but low follow-up after screening, incomplete referrals, rising GP withdrawal and evidence gaps in Domain 5. All five responses used, question 5.3 left unanswered, "Not applicable" on 3.3. The sample decision is **Improve**, presented as the fictional assessment team's proposed recommendation, never chosen by the app.
- While the demo is loaded, every page shows: "Demo: made-up PeKa Sihat example. Illustrative, not official MOH data."

**Out of scope:** Real or near-real figures, demos for other programmes.

**Data touched:** The whole record is **replaced** by the demo, only after the user confirms.

**Risk: Medium.** The figures could be mistaken for official numbers, or look close to real GMEC figures. *Control:* round invented numbers, a clear label, and Dr Hasanah reviews the demo text before merging and again before the panel presentation.

**How you'll check it:** Load the demo. Look through every page. Confirm no indicator or figure resembles the real GMEC list or working figures.

---

## Ticket 7: Summary rules and Summary page

**Outcome:** The Summary page brings the five domains together into strengths, areas for attention, concerns, evidence gaps, not applicable and incomplete items, **with no score of any kind**.

**Acceptance criteria**
- The summary rules are one small, separate function that follows the table in ARCHITECTURE.md section 4 exactly:
  - Supported by evidence → **Strength**
  - Partially supported → **Area for attention**
  - Not supported by evidence → **Concern**
  - Insufficient evidence → **Evidence gap**
  - Not applicable → listed separately
  - Not answered → **Incomplete**
- Each item shows the question and the evidence and notes behind it. Each domain's challenges and evidence-gap notes are listed too.
- Counts are shown **per domain only**, labelled "Number of questions". There is **no total, average, percentage, score, rating, ranking or overall label** across domains.
- **Indicator results:** for each domain, the number of linked indicators for each "Target met?" value (Yes / Partly / No / No data / not yet chosen), labelled "Number of indicators". Key indicators are listed by name with their result. There is **no total or percentage across indicators** and no combined figure across domains.
- Indicators with "No data" are listed under the domain's **evidence gaps**.
- Evidence gaps carry the wording: "An evidence gap is a finding, not a sign of poor performance."
- Colours and layout do not suggest a grade (no traffic-light rating).
- **Decided:** the Summary is organised **by domain**, in order 1–5, never sorted by results. Within each domain the groups keep a **fixed order**: Strengths, Areas for attention, Concerns, Evidence gaps, Not applicable, Incomplete. Each item shows its evidence, interpretation and remarks **in full**. Not applicable and Incomplete appear in each domain's section.
- **No overall label, verdict or summary sentence for any domain** (for example "mostly strong", "weak" or "at risk"). Each domain shows only its grouped findings and counts labelled as counts.
- Indicators not linked to any domain are listed separately, so nothing disappears silently.
- Automated tests (house rule 7):
  - Main path: the demo record is grouped correctly.
  - "Insufficient evidence" goes to evidence gaps, never to concerns.
  - An empty assessment shows everything as incomplete, without errors.
  - The summary output contains no total, average or score field.
  - Indicator counts are per domain only; "No data" goes to evidence gaps; there is no total or percentage across indicators.

**Out of scope:** Scores or rankings, charts, AI-written analysis, the app suggesting a decision.

**Data touched:** **Reads** the whole record. Changes nothing.

**Risk: High.** This is where a score could creep in, even indirectly, through an overall count or a coloured rating. *Control:* tests, the different-AI-model review, and Dr Hasanah checks the page specifically for anything that reads as a rating.

**How you'll check it:** Load the demo and open Summary. Compare one domain with its assessment page. Look for any number that could be read as a score: there should be none.

---

## Ticket 8: Decision and recommendations

**Outcome:** The team can record a **proposed** management decision, with its justification, recommendations and next steps.

**Acceptance criteria**
- Choose one option: **Continue, Improve, Redesign, Scale, Stop**, each with a one-line plain description.
- Fields: *justification*, *recommendations* (list), and *next steps* (list). Each next step has, to confirm: action, responsible party, timeframe.
- A visible note: "This is a proposed recommendation. It does not replace professional judgement or authorised management decisions."
- A short reminder of the summary (for example, number of evidence gaps per domain, including indicators with "No data", labelled as counts) is shown for reference.
- Everything is auto-saved.
- **Decided (Dr Hasanah):**
  - Option descriptions (working descriptions for the toolkit, not official MOH definitions or decision criteria): **Continue**: Maintain the programme's current design and delivery. **Improve**: Maintain the programme with targeted improvements to address identified findings. **Redesign**: Make substantial changes to the programme's design or delivery model. **Scale**: Expand the programme's reach, coverage or implementation. **Stop**: Discontinue the programme or plan its phase-out.
  - Radio buttons, nothing pre-selected, with *Clear choice*. Clearing or changing the option never deletes the justification, recommendations or next steps.
  - Next steps: *Action*, *Responsible (role or designation)* and *Timeframe*, all free text. Removing a recommendation or next step asks first.
  - Summary reminder: **evidence gaps only**, per domain: questions answered "Insufficient evidence" and indicators marked "No data", labelled as counts; optionally the number of unanswered questions per domain, as a reminder only. A link to the full Assessment Summary. The six finding-group counts are **not** repeated here.
  - A short guidance note under *Justification* invites the team to explain the rationale, relevant findings, evidence limitations and wider considerations (policy priorities, resources, stakeholders, other evidence).
  - The proposed option is the assessment team's professional judgement. Evidence gaps and incomplete responses never determine or prevent a decision. Recommendations and next steps are never filled in automatically. No scoring, decision algorithm, automatic recommendation or approval workflow.

**Out of scope:** The app suggesting or choosing an option, tracking actions to completion, reminders, approval workflows.

**Data touched:** The **decision** part of the record.

**Risk: Medium.** Next steps could grow into an action-tracking system, which is out of scope. *Control:* next steps are simple text lists only.

**How you'll check it:** Choose *Improve*, write a justification and two next steps. Refresh: still there.

---

## Ticket 9: Print-friendly report

**Outcome:** One clear report of the whole assessment that can be printed or saved as PDF from the browser.

**Acceptance criteria**
- `/report` shows the profile, the indicators (grouped by sustainability domain, key indicators marked, all values exactly as entered), the expenditure table, outcome data, each domain's responses and notes, the summary, and the proposed decision with next steps.
- A *Print / Save as PDF* button opens the browser's print window.
- When printed, the step bar and buttons are hidden, sections do not break awkwardly, and long text is not cut off.
- The report shows the date it was produced, the illustrative label (when demo data is loaded), and the "proposed recommendation" note.
- **No score, total, rating or ranking** appears in the report, including no totals of expenditure and no percentage of targets met.
- Checked in Chrome and Edge.
- **Decided (Dr Hasanah), existing data only, no new fields:**
  - Title: "Measuring What Matters: Sustainability Assessment Report", followed by the programme name. The title block also shows period covered, assessment date, assessment team, the date the report was produced and the date last saved.
  - **"Illustrative, not official MOH data" on every report**, plus the demo label when the demo is loaded.
  - **"At a glance"** right after the title block: the proposed option with its description, the justification and the next steps. The full "Proposed decision" section stays at the end.
  - **Existing programme data:** key indicators in the main section; the **full indicator list** (grouped by sustainability domain, then indicators not linked to a domain, all values exactly as entered) in an **Annex** at the end; expenditure exactly as entered, with no totals; outcome data.
  - **Assessment findings by domain:** one section laid out like the Summary (Domains 1–5, the six groups in fixed order, each answer with its evidence, interpretation and remarks, counts labelled as counts, domain notes). Answers are not printed twice.
  - **Footer on every printed page:** "Proposed recommendation, not an authorised decision. Illustrative, not official MOH data. Handle according to MOH document rules."

**Out of scope:** PDFs made on the server, MOH logos or official letterhead, emailing from the app.

**Data touched:** **Reads** the whole record. Changes nothing.

**Risk: Medium.** Printing differs between browsers, so page breaks can look poor. *Control:* print the demo to PDF in both browsers and attach the PDFs to the ticket review.

**How you'll check it:** Load the demo. Save the report as PDF. Read it as a decision-maker would.

---

## Ticket 10: Draft file: download and open

**Outcome:** The team can download an assessment as a draft file, open it again later or on another computer, and get every input back.

**Acceptance criteria**
- *Download draft* on Home saves a `.json` file named, for example, `MWM-draft-PeKa-Sihat-2027-01-15.json`.
- *Open draft* on Home reads a chosen file **on the computer only**. Nothing is uploaded.
- Before opening, the file is checked:
  - It must be 1 MB or smaller.
  - It must be readable JSON.
  - It must pass the shape check (Zod).
  - Its version must be one this app understands.
- If a check fails, a plain message explains why, and the current work is untouched.
- If the file passes, the app shows the programme name and date last saved and asks before replacing the current draft.
- The file is treated as data only: never run, never shown as raw HTML.
- Automated tests (house rule 7):
  - Main path: a valid file is accepted, with indicators and expenditure restored exactly.
  - Wrong shape, file too large, not JSON, and newer version are each rejected.

- **Decided (Dr Hasanah):**
  - File name: `MWM-draft-<programme name>-<download date>-<time>.json`, for example `MWM-draft-PeKa-Sihat-2026-12-04-1645.json`, with the programme name made safe for file names. Date and time are the computer's local time when downloading.
  - *Download draft* and *Open draft* are on **Home only**. The file contains exactly the saved assessment (read from browser storage). Download is switched off while the tab has unsaved changes or a conflict. Read-only tabs can download but not open.
  - A note by the buttons: the draft file is not encrypted, contains the whole assessment, must be stored and shared according to MOH document rules, and only one person should work on the live draft at a time.
  - Opening uses the Start new safeguards (only the exact version confirmed is replaced; unsaved typing is never discarded). The question shows the file's programme name, last saved date and whether it is the demo, what will be replaced, and suggests downloading the current draft first.
  - **Damaged or other-format saved data** gets *Download the saved data as it is*, as a backup before deleting; the app cannot open such a file, and says so.

**Out of scope:** Passwords or encryption (decided in SYSTEM_DESIGN.md), merging two drafts, sending files from the app, cloud storage.

**Data touched:** The whole record is **exported**, and **replaced** on open, only after the user confirms.

**Risk: High.** The file comes from outside, so it could be damaged or deliberately harmful. *Control:* the four checks, data-only handling, tests for each failure, and the different-AI-model review.

**How you'll check it:** Load the demo and download it. Reset. Open the file: everything returns. Try opening a random file (for example a photo): a clear message appears and nothing changes.

---

## Ticket 11: Polish and full check

**Outcome:** The full app is checked end to end against the brief and is ready for the team.

**Acceptance criteria**
- Every acceptance criterion in BRIEF.md section 8 is checked and ticked, with a note of how.
- Every form field has a label. The app can be used with the keyboard. Layouts work on laptop and tablet.
- Wording is plain throughout and speaks to "the assessment team" (ARCHITECTURE.md section 6).
- A full smoke test is written down and passed: every screen, refresh, demo, print, draft file, and phone/tablet size.
- A full-app review by a different AI model, with every finding fixed or answered.
- A short `web/README.md` explains how to run the app and tests.

- **"Accept suggestion" button** (requested by Dr Hasanah): for an indicator whose sustainability domain is still the app's suggestion (from the CSV import), a small button lets the team confirm the suggestion without changing it, which removes the "suggested" mark.
- **Domain pages, linked indicators** (from the Ticket 5 review, requested by Dr Hasanah):
  - list **key indicators first**; otherwise keep the existing order;
  - show each indicator's **Type (Indikator / Pelaporan)**, so reporting-only indicators with no target are not mistaken for missing data.
- **Browser-check improvements** (from the Ticket 6 review, non-blocking):
  - include Domains 2 and 4 in the demo-banner check (currently Home, Profile, Domains 1, 3, 5, Summary, Decision and Report);
  - make the Domain 3 demo check actually look for DEMO-06's suggested-domain label, or correct its description (it currently checks only that 3.3 is Not applicable).
- **Summary improvements** (from the Ticket 7 review, non-blocking):
  - make unreviewed suggested domain mappings visible on the Summary even when the indicator is neither a key indicator nor "No data";
  - strengthen the summary tests: check the exact permitted summary structure, and confirm the original assessment record is unchanged after summarising;
  - show the evidence-gap explanation for unlinked indicators marked "No data";
  - consider simple links between the five domain sections on the Summary page.
- **Decision page improvements** (from the Ticket 8 review, non-blocking):
  - strengthen behavioural tests to confirm that changing assessment findings never changes the decision, recommendations or next steps;
  - extend browser checks for data preservation when changing the option, and for removing a recommendation (including Cancel);
  - return keyboard focus to the option radio group after *Clear choice*;
  - make clear in the unsaved-changes list that recommendations are numbered by position (for example after one is removed).
- **Report improvements** (from the original Ticket 9 review, non-blocking; 3 Should fix, 3 Minor):
  - *Should fix:* **Report production timestamp**: update the timestamp when preparing the report for printing, or rename it to reflect when the report was opened.
  - *Should fix:* **Privacy reminder**: make clear that the report is generated locally, but printing destinations and exported copies may have privacy implications.
  - *Should fix:* **Print layout testing**: test the actual A4 print width with long evidence, indicator names, remarks and next-step descriptions, to prevent content overflow.
  - *Minor:* **Disclaimer in At a glance**: include the full proposed-recommendation disclaimer in this section.
  - *Minor:* **Definition-list accessibility**: correct the use of `dt` and `dd` elements outside their parent definition list (`dl`).
  - *Minor:* **Blank field explanation**: add a note: "A dash indicates information that has not been entered."
- **Draft file improvements** (from the Ticket 10 review, non-blocking):
  - prevent overlapping file selections from creating out-of-date confirmations;
  - strengthen tests for keeping unsaved typing and for failed replacement writes;
  - add a browser check that script-like content in an opened draft is displayed as ordinary text;
  - show an error when a damaged-data backup cannot be read or created;
  - reject an invalid Open action explicitly instead of falling through to Reset.

- **Added by Dr Hasanah for Ticket 11:**
  - **Report:** also print the footer line once at the end of the report, as a fallback (page footers only print in recent Chrome/Edge); check it appears in the PDF.
  - **CSV import** (from the Ticket 4 review): the import question says clearly that replacing the indicator list cannot be undone.
  - **CSV import** (from the Ticket 4 review): a clear error if the browser cannot read the chosen file.
- **Decided for Ticket 11 (Dr Hasanah):** do all items above. The report's "Report produced" time is updated at the moment of printing. An accessibility checker (axe-core) is used as a developer-only tool in the browser checks. The full-app review uses a summary plus key source files, one round only (then must-fix only).
- **After the pilot (not V1):** the other two Ticket 4 review items: stricter handling of malformed CSV quotes, and separate normalisation for the monitoring type.

**Out of scope:** New features. Anything new goes into BRIEF.md first (house rule 2).

**Data touched:** None new.

**Risk: Low.** *Watch for:* "small polish" turning into new features.

**How you'll check it:** Follow the written smoke test yourself on the preview, from start to report.

---

## Ticket 12: Go live

**Outcome:** The live link (measuringwhatmattersv1.vercel.app) shows the real V1 app instead of the prototype.

**Before doing it (house rule 1):**
- **What changes:** the live Vercel project's Root Directory switches from `prototype` to `web`.
- **What could be lost:** the prototype is no longer at the live link. It stays in the `/prototype` folder. No assessment data is lost, because the prototype saves nothing and V1 data lives only in users' browsers.
- **How to undo:** switch the Root Directory back, or use Vercel's Instant Rollback.
- **Tried on a copy first:** the second Vercel project from Ticket 1 has run the same `web/` app throughout.

**Acceptance criteria**
- Dr Hasanah gives explicit approval to go live.
- The live link shows V1. The smoke test passes on the live link.
- The deployment page confirms the Singapore region.
- The Content Security Policy header is present on the live site.

**Out of scope:** A custom domain, sign-in, or anything for Version 2.

**Data touched:** None.

**Risk: Medium.** A setting could differ between the preview project and the live project. *Control:* run the smoke test immediately after switching; roll back if anything fails.

**How you'll check it:** Open the live link on your laptop and a tablet. Run through the smoke test.
