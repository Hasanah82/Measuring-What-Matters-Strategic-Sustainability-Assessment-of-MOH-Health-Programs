# Measuring What Matters: V1 web app

The Version 1 app described in `../BRIEF.md`: a guided sustainability assessment for the PeKa Sihat programme (programme profile and existing data, five sustainability domains, summary, proposed decision, printable report, draft files). It runs entirely in the browser. Assessment data is saved in the browser's local storage on the user's computer and is never sent to a server. The app never calculates a score, total, rating or ranking.

How it is built: `../ARCHITECTURE.md` and `../SYSTEM_DESIGN.md`. The plan and decisions: `../TICKETS.md`.

## Run it on your computer

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. To try the app with made-up data, click **Load PeKa Sihat demo** on Home.

## Automated tests

```bash
npm test
```

These check, without a browser:
- the assessment framework against BRIEF.md word for word
- the saved-record rules
- every auto-save and two-tab safeguard (using a pretend browser storage)
- the CSV reader and import rules
- the summary rules (including that no score, total or verdict can appear)
- the decision safeguards
- the report helpers
- the draft-file checks

Test files use made-up data only (`test-fixtures/`).

## Code check and build

```bash
npm run lint
npm run build
```

## Real-browser checks

These open the real app in a headless Chrome browser and check every ticket end to end: the security policy, saving, the read-only second tab, confirmations, the CSV import, the demo, the summary, the decision, printing to PDF and draft files. They also check accessibility (axe-core, WCAG 2.1 A and AA) and that no assessment data leaves the computer. They use made-up data only.

1. Install the browser once (only needed the first time):

   ```bash
   npx playwright install chromium
   ```

2. Build and start the app in one terminal:

   ```bash
   npm run build && npm start
   ```

3. In a second terminal, run the checks:

   ```bash
   npm run verify:browser
   ```

   Each check prints PASS or FAIL. To check a different address, set `BASE_URL`, for example `BASE_URL=http://localhost:3123 npm run verify:browser`.

Playwright and axe-core are developer tools only. They are not part of the app that users receive.

## Manual smoke test

`SMOKE-TEST.md` is a step-by-step checklist for a person to follow on the preview or live link, from start to report. It ends with the BRIEF.md acceptance criteria and how each one is checked.
