# Smoke test: Measuring What Matters V1

A step-by-step check of the whole app, from start to report. Follow it on the **preview link** (or the live link after Ticket 12) in **Chrome or Edge**, using made-up data only. Each step says what you should see. Tick each box as you go.

Allow about 30 minutes. If anything looks different, take a screenshot and note the step number.

## 1. Home and saving

- [ ] 1.1 Open the app. The **Home** page shows "Before you start" (do not enter patient-level, personal or confidential information; saved in this browser only; not encrypted; clearing browser data deletes it; one tab at a time).
- [ ] 1.2 If an assessment is saved, click **Reset**, then **Yes, delete it**. Home says "There is no saved assessment in this browser."
- [ ] 1.3 Click **Start new assessment**. You go to **Step 1: Programme profile**.
- [ ] 1.4 Type a programme name and an objective. "Saving…" then "Saved in this browser at …" appears at the top right.
- [ ] 1.5 **Refresh** the page (F5). Everything you typed is still there.
- [ ] 1.6 Close the tab and open the app again. Home shows the programme name, "Last saved …" and **Resume**.

## 2. Existing programme data (Profile)

- [ ] 2.1 Under **Indicators**, click **Add indicator**. Type a code, name and target such as "95-110%". Choose a sustainability domain, key indicator and "Target met?" ("No data" says it is an evidence gap, not poor performance). Click **Done**.
- [ ] 2.2 Click **Add financial year / reporting period** and type "RM 1,200,000" as the budget. Nothing is added up anywhere.
- [ ] 2.3 Click **Remove** on the indicator: it asks first. Click **Cancel**.
- [ ] 2.4 Type outcome evidence and its source. Refresh: everything is exactly as typed.

## 3. CSV import (made-up file only)

- [ ] 3.1 Click **Import indicators from CSV** and choose the made-up sample `gmec-sample-made-up.csv`. The question says **7 PeKa Sihat indicators found, 5 rows for other levels left out**, that it replaces all current indicators and that **this cannot be undone**.
- [ ] 3.2 Click **Yes, replace and import**. CTH-01 to CTH-07 appear; some domains say "(suggested)".
- [ ] 3.3 Edit **CTH-01** and click **Accept suggestion**: "(suggested)" disappears and the domain stays the same.
- [ ] 3.4 Try importing a photo: "The file was not imported" appears and nothing changes.

## 4. Demo

- [ ] 4.1 Go to **Home** and click **Load PeKa Sihat demo**, then **Yes, load the demo**.
- [ ] 4.2 Every page shows the violet banner "Demo: made-up PeKa Sihat example. Illustrative, not official MOH data." Home shows "Demo (made-up)".
- [ ] 4.3 Look through Profile and Domains 1–5. Nothing resembles real GMEC working figures.

## 5. Sustainability assessment (Domains 1–5)

- [ ] 5.1 Click **2. Assessment**. Each domain button shows "x of 3 questions answered" (a count, not a score).
- [ ] 5.2 Domain pages show linked indicators at the top (key indicators first, with their Type), then the three questions with all five response options as radio buttons.
- [ ] 5.3 In Domain 1, change an answer and type evidence. Go to Domain 3 and back: everything is there. Refresh: still there.
- [ ] 5.4 **Clear answer** returns a question to "Not answered yet."

## 6. Summary

- [ ] 6.1 Click **3. Summary**. Domains 1–5 appear in order, each with the six groups in the same order (Strengths, Areas for attention, Concerns, Evidence gaps, Not applicable, Incomplete).
- [ ] 6.2 Counts say "Number of questions" and "Number of indicators", for each domain only. **There is no total, average, percentage, score, rating, ranking or verdict anywhere.**
- [ ] 6.3 Evidence gaps carry "An evidence gap is a finding, not a sign of poor performance."
- [ ] 6.4 The "Go to" links jump to each domain.

## 7. Decision

- [ ] 7.1 Click **4. Decision**. The note says it is a proposed recommendation that does not replace professional judgement or authorised management decisions.
- [ ] 7.2 "Evidence gaps, for reference" shows only Insufficient evidence and No data counts per domain.
- [ ] 7.3 Choose **Improve**, write a justification and add two next steps. Refresh: still there.
- [ ] 7.4 **Clear choice** keeps the justification, recommendations and next steps.

## 8. Report and PDF

- [ ] 8.1 Click **Report** (top right). The report shows the title and programme name, "Report produced", the illustrative label, At a glance (with the disclaimer), profile, existing data, findings by domain, proposed decision and the Annex.
- [ ] 8.2 Click **Print / Save as PDF**, choose **Save as PDF**, and save it. In the PDF: the app's menus and buttons are not shown; the footer line is at the bottom of every page and once at the end; nothing is cut off.
- [ ] 8.3 Read the PDF as a decision-maker would. No score, total or ranking.

## 9. Draft file

- [ ] 9.1 On **Home**, click **Download draft**. A file named like `MWM-draft-PeKa-Sihat-demo-2026-12-06-1100.json` is saved.
- [ ] 9.2 Click **Reset**, then **Yes, delete it**.
- [ ] 9.3 Click **Open draft**, choose the downloaded file, then **Yes, open the draft**. Everything returns.
- [ ] 9.4 **Open draft** with a photo: "The draft file was not opened" and nothing changes.

## 10. Two tabs, tablet and phone

- [ ] 10.1 Open the app in a second tab. It says the assessment is open for editing in another tab and is read-only. Close the first tab: the second becomes editable.
- [ ] 10.2 On a tablet (or a narrow browser window), the pages fit without sideways scrolling.
- [ ] 10.3 On a phone, Home and Profile are usable.

## BRIEF.md section 8: acceptance criteria

Each criterion is checked by the steps above, by the automated tests (`npm test`) and by the browser checks (`npm run verify:browser`).

| # | Acceptance criterion (BRIEF.md section 8) | How it is checked | Status |
|---|---|---|---|
| 1 | Users can enter and edit programme information and quantitative data. | Steps 1.3–1.5 and 2.1–2.4; browser checks for Tickets 2–3. | ✓ |
| 2 | Users can import an indicator list from a CSV file in the GMEC column layout; the file is checked in the browser and never uploaded. | Steps 3.1–3.4; CSV unit tests; browser checks for Ticket 4, including the network check. | ✓ |
| 3 | Indicator results are shown per indicator and as per-domain counts only, with no total, percentage or score. | Steps 2.1 and 6.2; summary unit tests (exact structure, no score fields). | ✓ |
| 4 | Users can complete all five sustainability domains and document evidence and gaps. | Steps 5.1–5.4; browser checks for Ticket 5. | ✓ |
| 5 | The application consolidates findings without generating a numerical sustainability score. | Steps 6.1–6.4; summary unit tests; browser checks for Ticket 7. | ✓ |
| 6 | Users can record a proposed management decision and justification. | Steps 7.1–7.4; decision unit tests; browser checks for Ticket 8. | ✓ |
| 7 | Assessment progress is retained when the browser is refreshed. | Steps 1.5, 2.4, 5.3, 7.3; auto-save unit tests; browser checks for Ticket 2. | ✓ |
| 8 | A consolidated report can be printed or saved as PDF. | Steps 8.1–8.3; browser checks for Ticket 9, including a real A4 PDF. | ✓ |
| 9 | An assessment draft can be downloaded as a file and opened again with all inputs restored. | Steps 9.1–9.4; draft-file unit tests (including a large round trip); browser checks for Ticket 10. | ✓ |
| 10 | The application can be deployed and accessed through Vercel. | Every ticket's Vercel preview; mwmv1web.vercel.app; the live link switches in Ticket 12. | ✓ (preview); live in Ticket 12 |

Status ✓ means checked by the developer (automated tests and browser checks). Dr Hasanah's own run of this smoke test is the final check.
