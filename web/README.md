# Measuring What Matters: V1 web app

The Version 1 app described in `../BRIEF.md`. It runs entirely in the browser: assessment data is saved in the browser's local storage on the user's computer and is never sent to a server.

## Run it on your computer

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## Automated tests

```bash
npm test
```

These check the assessment framework against BRIEF.md, the saved-record rules, and every auto-save safeguard (using a pretend browser storage).

## Real-browser checks

These open the real app in a headless Chrome browser and check the security policy, saving, the read-only second tab, confirmations, failure messages, and that no assessment data leaves the computer. They use made-up text only.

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

Playwright is a developer tool only. It is not part of the app that users receive.
