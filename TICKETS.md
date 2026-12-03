# Tickets: Measuring What Matters (Version 1)

The V1 app from [BRIEF.md](./BRIEF.md), split into small tickets (course book 4.6). They follow [ARCHITECTURE.md](./ARCHITECTURE.md), [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md) and the house rules in [CLAUDE.md](./CLAUDE.md). If they disagree, **the brief wins**.

> **Status:** draft for Dr Hasanah's review. No code has been written.

## How the tickets work

- **One ticket at a time, in order.** The app works after every ticket and adds one visible piece.
- **Each ticket has its own branch** (for example `ticket/02-profile`), small commits, a Vercel preview and Dr Hasanah's approval before merging to `main` (house rule 6).
- **Every ticket must also meet the Definition of Done** in ARCHITECTURE.md section 7, which is not repeated below: seen working, nothing out of scope, no score anywhere, inputs survive a refresh, works on laptop and tablet, no real data, reviewed by a different AI model, checked on a preview link.
- **"How you'll check it"** lists a few clicks for Dr Hasanah to try on the preview before approving.
- **Risk levels:** Low = easy to fix if wrong. Medium = could cause rework. High = touches a safety rule (no scores, data stays on the computer, untrusted files).

## Assumptions (please confirm)

1. **Previews use a second Vercel project** pointing at the `web/` folder. The current project and live link keep showing the prototype until Ticket 11.
2. **Demo label wording:** "Illustrative, not official MOH data" (as in CLAUDE.md). ARCHITECTURE.md uses "Illustrative only, not official MOH data". One should be chosen and the other file updated.
3. **Field lists** in Tickets 2, 3 and 7 are proposals for Dr Hasanah to confirm. They are not official GMEC fields.

## Overview

| # | Ticket | Brief | Risk |
|---|---|---|---|
| 1 | Empty shell | — | Medium |
| 2 | Saved record, Home and Programme profile | F1, F7 | Medium |
| 3 | Existing programme data | F2 | Low |
| 4 | Assessment pages (five domains) | F3, F4 | Medium |
| 5 | PeKa B40 demo data | — | Medium |
| 6 | Summary rules and Summary page | F5 | **High** |
| 7 | Decision and recommendations | F6 | Medium |
| 8 | Print-friendly report | F8 | Medium |
| 9 | Draft file: download and open | F9 | **High** |
| 10 | Polish and full check | All | Low |
| 11 | Go live | — | Medium |

---

## Ticket 1: Empty shell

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
- One `Assessment` record is defined with **every field V1 will need** (profile, existing data, five domains, decision), plus a `version` number and a "last saved" date. Defining it all now means later tickets add screens without changing saved work.
- `framework.ts` holds the five domains and fifteen guided questions, copied word for word from BRIEF.md section 5.
- A shape check (Zod) confirms the saved record is valid when the app loads it.
- **Home:** *Start new assessment*, *Resume* (showing programme name and date last saved), and *Reset* (asks "Are you sure?" first).
- Home shows a short notice: do not enter patient-level or confidential data. It also states the honest limits from SYSTEM_DESIGN.md section 5 (same browser profile, clearing browser data deletes the work).
- **Profile page (F1)** fields, to confirm: programme name, owner/division, objectives, target population, intended outcomes, assessment date, assessment team.
- Every change is saved automatically. A small "Saved" indicator shows this.
- If the saved record is damaged or browser storage is blocked, the app shows a plain message and does not crash or wipe anything silently.
- Tests: save and load return the same record; a damaged record is caught.

**Out of scope:** Existing data, domain questions, demo data, draft files.

**Data touched:** The whole `Assessment` record is created; only the **profile** part is filled in. Stored in the browser's local storage only.

**Risk: Medium.** If the record shape is wrong, later tickets need rework. *Control:* Dr Hasanah reviews the field list before this ticket is built. A second risk is a "flash" or error because the server cannot see local storage. *Control:* the saved record is read only once the page is open in the browser.

**How you'll check it:** Start new. Type a programme name and objectives. Refresh: still there. Close the tab and reopen: Home offers *Resume*. Press *Reset*: it asks first, then clears.

---

## Ticket 3: Existing programme data

**Outcome:** The team can record the programme's existing evidence (indicators, expenditure and outcome data) on the Profile step, without re-entering anything as new reporting.

**Acceptance criteria**
- **Indicators table:** add, edit and remove rows. Fields, to confirm: indicator name, period, target, achievement, data source, remarks.
- **Expenditure table:** add, edit and remove rows. Fields, to confirm: period, allocation, expenditure, data source, remarks.
- **Outcome data:** a free-text box for available outcome evidence and its source.
- Numbers are shown **exactly as entered**. The app does not calculate anything from them.
- Removing a row asks first.
- Everything is auto-saved and survives a refresh.

**Out of scope:** Calculated percentages, charts, links to MOH systems, uploading spreadsheets, and any official GMEC indicator list or formula.

**Data touched:** The **existing data** part of the record.

**Risk: Low.** *Watch for:* the tables being hard to use on a tablet. They are checked at tablet size.

**How you'll check it:** Add two indicators and one expenditure row. Edit one, remove one. Refresh: everything is as you left it.

---

## Ticket 4: Assessment pages (five domains)

**Outcome:** The team can work through all five domains, one page each, answering the guided questions and recording evidence, findings and gaps.

**Acceptance criteria**
- `/assessment/1` to `/assessment/5` are built from `framework.ts`, so changing a question in that one file changes the app.
- For each question: one response from the five options in BRIEF.md (or left unanswered), plus *supporting evidence*, *interpretation* and *remarks*.
- For each domain: *implementation challenges* and *evidence gaps / missing information*.
- *Previous* and *Next* buttons move between domains. Nothing typed is lost when moving back and forth.
- The step bar shows each domain's progress as "x of 3 questions answered": a progress count, labelled as a count.
- A page number outside 1–5 shows a friendly "Page not found".

**Out of scope:** Summary, any grouping or count across domains, adding or editing questions in the app, file attachments.

**Data touched:** The **domains** part of the record.

**Risk: Medium.** The pages hold a lot of text, so they could feel long or lose typing. *Control:* auto-save after each change, and check typing and navigation at tablet size.

**How you'll check it:** Answer two questions in Domain 1 with notes. Go to Domain 3, then back to Domain 1: everything is there. Refresh: still there.

---

## Ticket 5: PeKa B40 demo data

**Outcome:** One click loads a complete, clearly made-up PeKa B40 example, for demonstrations, training and testing the next tickets.

**Acceptance criteria**
- Home has *Load PeKa B40 demo*. If there is current work, it asks before replacing it.
- The demo fills the profile, existing data, all five domains and a sample decision. Between them, the responses use **all five response options** and leave at least one question unanswered, so the summary can be tested properly.
- Figures are **round and made up**, not taken from the GMEC report or any internal document.
- The illustrative label is shown prominently while demo data is loaded.
- A test confirms the demo record passes the shape check.

**Out of scope:** Real or near-real figures, demos for other programmes.

**Data touched:** The whole record is **replaced** by the demo, only after the user confirms.

**Risk: Medium.** The figures could be mistaken for official numbers, or look close to real GMEC figures. *Control:* round invented numbers, a clear label, and Dr Hasanah reviews the demo text before merging and again before the panel presentation.

**How you'll check it:** Load the demo. Look through every page. Confirm nothing resembles real GMEC working figures.

---

## Ticket 6: Summary rules and Summary page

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
- Evidence gaps carry the wording: "An evidence gap is a finding, not a sign of poor performance."
- Colours and layout do not suggest a grade (no traffic-light rating).
- Automated tests (house rule 7):
  - Main path: the demo record is grouped correctly.
  - "Insufficient evidence" goes to evidence gaps, never to concerns.
  - An empty assessment shows everything as incomplete, without errors.
  - The summary output contains no total, average or score field.

**Out of scope:** Scores or rankings, charts, AI-written analysis, the app suggesting a decision.

**Data touched:** **Reads** the whole record. Changes nothing.

**Risk: High.** This is where a score could creep in, even indirectly, through an overall count or a coloured rating. *Control:* tests, the different-AI-model review, and Dr Hasanah checks the page specifically for anything that reads as a rating.

**How you'll check it:** Load the demo and open Summary. Compare one domain with its assessment page. Look for any number that could be read as a score: there should be none.

---

## Ticket 7: Decision and recommendations

**Outcome:** The team can record a **proposed** management decision, with its justification, recommendations and next steps.

**Acceptance criteria**
- Choose one option: **Continue, Improve, Redesign, Scale, Stop**, each with a one-line plain description.
- Fields: *justification*, *recommendations* (list), and *next steps* (list). Each next step has, to confirm: action, responsible party, timeframe.
- A visible note: "This is a proposed recommendation. It does not replace professional judgement or authorised management decisions."
- A short reminder of the summary (for example, number of evidence gaps per domain, labelled as counts) is shown for reference.
- Everything is auto-saved.

**Out of scope:** The app suggesting or choosing an option, tracking actions to completion, reminders, approval workflows.

**Data touched:** The **decision** part of the record.

**Risk: Medium.** Next steps could grow into an action-tracking system, which is out of scope. *Control:* next steps are simple text lists only.

**How you'll check it:** Choose *Improve*, write a justification and two next steps. Refresh: still there.

---

## Ticket 8: Print-friendly report

**Outcome:** One clear report of the whole assessment that can be printed or saved as PDF from the browser.

**Acceptance criteria**
- `/report` shows the profile, existing data, each domain's responses and notes, the summary, and the proposed decision with next steps.
- A *Print / Save as PDF* button opens the browser's print window.
- When printed, the step bar and buttons are hidden, sections do not break awkwardly, and long text is not cut off.
- The report shows the date it was produced, the illustrative label (when demo data is loaded), and the "proposed recommendation" note.
- **No score, total, rating or ranking** appears in the report.
- Checked in Chrome and Edge.

**Out of scope:** PDFs made on the server, MOH logos or official letterhead, emailing from the app.

**Data touched:** **Reads** the whole record. Changes nothing.

**Risk: Medium.** Printing differs between browsers, so page breaks can look poor. *Control:* print the demo to PDF in both browsers and attach the PDFs to the ticket review.

**How you'll check it:** Load the demo. Save the report as PDF. Read it as a decision-maker would.

---

## Ticket 9: Draft file: download and open

**Outcome:** The team can download an assessment as a draft file, open it again later or on another computer, and get every input back.

**Acceptance criteria**
- *Download draft* on Home saves a `.json` file named, for example, `MWM-draft-PeKa-B40-2027-01-15.json`.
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
  - Main path: a valid file is accepted.
  - Wrong shape, file too large, not JSON, and newer version are each rejected.

**Out of scope:** Passwords or encryption (decided in SYSTEM_DESIGN.md), merging two drafts, sending files from the app, cloud storage.

**Data touched:** The whole record is **exported**, and **replaced** on open, only after the user confirms.

**Risk: High.** The file comes from outside, so it could be damaged or deliberately harmful. *Control:* the four checks, data-only handling, tests for each failure, and the different-AI-model review.

**How you'll check it:** Load the demo and download it. Reset. Open the file: everything returns. Try opening a random file (for example a photo): a clear message appears and nothing changes.

---

## Ticket 10: Polish and full check

**Outcome:** The full app is checked end to end against the brief and is ready for the team.

**Acceptance criteria**
- Every acceptance criterion in BRIEF.md section 8 is checked and ticked, with a note of how.
- Every form field has a label. The app can be used with the keyboard. Layouts work on laptop and tablet.
- Wording is plain throughout and speaks to "the assessment team" (ARCHITECTURE.md section 6).
- A full smoke test is written down and passed: every screen, refresh, demo, print, draft file, and phone/tablet size.
- A full-app review by a different AI model, with every finding fixed or answered.
- A short `web/README.md` explains how to run the app and tests.

**Out of scope:** New features. Anything new goes into BRIEF.md first (house rule 2).

**Data touched:** None new.

**Risk: Low.** *Watch for:* "small polish" turning into new features.

**How you'll check it:** Follow the written smoke test yourself on the preview, from start to report.

---

## Ticket 11: Go live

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
