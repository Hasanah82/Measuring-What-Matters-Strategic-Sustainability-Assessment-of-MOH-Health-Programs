// Real-browser checks for Measuring What Matters (Tickets 1 to 11).
//
// How to run (see README.md):
//   npm run build && npm start          (in one terminal)
//   npm run verify:browser              (in another)
// Optional: BASE_URL=http://localhost:3000 npm run verify:browser
//
// Uses made-up text only. Prints PASS/FAIL for each check and exits with
// code 1 if anything fails.

import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const AXE = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const SAMPLE_CSV = fileURLToPath(new URL("../test-fixtures/gmec-sample-made-up.csv", import.meta.url));

const base = process.env.BASE_URL ?? "http://localhost:3000";
const KEY = "mwm.assessment";
const MARK = "ZZMARKER"; // made-up text searched for in network traffic
const results = [];
const check = (name, ok, extra = "") => results.push([ok ? "PASS" : "FAIL", name, extra]);
const savedRe = /Saved in this browser at/;

const browser = await chromium.launch();
try {
  // ---------- Ticket 1: security policy and pages ----------
  {
    const ctx = await browser.newContext();
    const p = await ctx.newPage();
    const nonces = new Set();
    for (const path of ["/", "/profile", "/assessment/1", "/assessment/5", "/summary", "/decision", "/report"]) {
      const r = await p.goto(base + path);
      const csp = r.headers()["content-security-policy"] ?? "";
      nonces.add((csp.match(/nonce-([^']+)/) ?? [])[1]);
      check(`CSP on ${path}: own website only, no strict-dynamic`,
        csp.includes("default-src 'self'") && csp.includes("connect-src 'self'") && csp.includes("form-action 'none'") && !csp.includes("strict-dynamic"));
      check(`illustrative label on ${path}`, await p.getByText("Illustrative, not official MOH data").isVisible());
    }
    check("fresh nonce on every page", nonces.size === 7 && !nonces.has(undefined));
    const bad = await p.goto(base + "/assessment/01");
    check("bad domain address gives Page not found", bad.status() === 404);
    const blocked = await p.evaluate(async () => {
      try { await fetch("https://example.com/collect", { method: "POST", body: "x" }); return false; } catch { return true; }
    });
    check("browser blocks sending to an outside address", blocked);
    await ctx.close();
  }

  // ---------- Ticket 2: saving ----------
  const ctx = await browser.newContext();
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
  const net = [];
  const consoleMsgs = [];
  ctx.on("request", (r) => net.push({ url: r.url(), method: r.method(), body: r.postData() ?? "" }));
  await ctx.addInitScript(() => {
    window.__writes = 0;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "mwm.assessment") {
        window.__writes++;
        if (window.__failNow) { const e = new Error("full"); e.name = "QuotaExceededError"; throw e; }
      }
      return orig.call(this, k, v);
    };
  });
  const watch = (page) => page.on("console", (m) => consoleMsgs.push(`${m.type()}: ${m.text()}`));
  const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? "null"), KEY);
  const raw = (page) => page.evaluate((k) => localStorage.getItem(k), KEY);
  const writes = (page) => page.evaluate(() => window.__writes);
  const steps = (page) => page.getByRole("navigation", { name: "Assessment steps" });

  let p = await ctx.newPage();
  watch(p);
  await p.goto(base + "/");
  await p.getByText("There is no saved assessment in this browser.").waitFor();
  check("fresh Home: no saved assessment, nothing written", (await writes(p)) === 0 && (await saved(p)) === null);
  check("privacy notice: not encrypted, no patient data",
    (await p.locator("aside").getByText("not encrypted").isVisible()) && (await p.getByText("Do not enter patient-level").first().isVisible()));

  await p.getByRole("button", { name: "Start new assessment" }).click();
  await p.waitForURL(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  check("profile privacy reminder shown", await p.getByText("Use roles or designations rather than names").isVisible());
  check("assessment team asks for roles, not names", await p.getByText("Roles or designations, not personal names").isVisible());
  await p.getByLabel("Programme name").fill("PeKa Sihat");
  await p.getByLabel("Objectives").fill(`Target 95-110%, budget RM 1,200,000 ${MARK}`);
  await p.getByLabel("Assessment date").fill("2026-12-03");
  const savingShown = await p.getByText("Saving…").isVisible().catch(() => false);
  await p.getByText(savedRe).waitFor();
  const s1 = await saved(p);
  check('"Saving…" then "Saved", after the data is stored', savingShown && s1.profile.programmeName === "PeKa Sihat");
  check("figures kept exactly as typed", s1.profile.objectives === `Target 95-110%, budget RM 1,200,000 ${MARK}` && s1.profile.assessmentDate === "2026-12-03");
  check("record has an assessment id and a save id", typeof s1.assessmentId === "string" && typeof s1.saveId === "string" && s1.assessmentId !== s1.saveId);

  await p.reload();
  await p.getByLabel("Programme name").waitFor();
  check("refresh: values still there", (await p.getByLabel("Programme name").inputValue()) === "PeKa Sihat");
  check("refresh: loading wrote nothing", (await writes(p)) === 0);

  await p.getByLabel("Implementing agency").fill(`Made-up agency ${MARK}`);
  await steps(p).getByRole("link", { name: "Summary" }).click();
  await p.waitForURL(base + "/summary");
  const savedOnMove = await p
    .waitForFunction(([k, v]) => JSON.parse(localStorage.getItem(k) ?? "null")?.profile.implementingAgency === v, [KEY, `Made-up agency ${MARK}`], { timeout: 2000 })
    .then(() => true, () => false);
  check("change saved when moving to another page (within 2 seconds)", savedOnMove);
  await steps(p).getByRole("link", { name: "Profile" }).click();
  await p.waitForURL(base + "/profile");
  check("value still on screen after going back", (await p.getByLabel("Implementing agency").inputValue()) === `Made-up agency ${MARK}`);

  await p.getByLabel("Period covered").fill("2024 to 2025");
  await p.close({ runBeforeUnload: true });
  p = await ctx.newPage();
  watch(p);
  await p.goto(base + "/profile");
  await p.getByLabel("Period covered").waitFor();
  check("change saved when the tab is closed immediately", (await p.getByLabel("Period covered").inputValue()) === "2024 to 2025");

  await p.getByLabel("Target population").fill("Made-up population");
  await p.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  check("change saved immediately when the tab is hidden", (await saved(p)).profile.targetPopulation === "Made-up population");
  await p.evaluate(() => { delete document.visibilityState; });

  // ---------- Only one tab can edit ----------
  const b = await ctx.newPage();
  watch(b);
  await b.goto(base + "/profile");
  await b.getByText("This assessment is open for editing in another tab or window.").waitFor();
  check("second tab opens read-only, with an explanation", await b.getByLabel("Programme name").isDisabled());
  await p.getByLabel("Programme owner (division)").fill("Written in the editing tab");
  await p.getByText(savedRe).waitFor();
  await b.waitForFunction(() => document.querySelector("#profile-programmeOwner")?.value === "Written in the editing tab");
  check("read-only tab shows the editing tab's saves", true);
  await b.goto(base + "/");
  await b.getByRole("heading", { name: "Saved assessment" }).waitFor();
  check("read-only tab offers View, not Start new or Reset",
    (await b.getByRole("link", { name: "View" }).isVisible()) && (await b.getByRole("button", { name: "Reset" }).count()) === 0);
  await b.goto(base + "/profile");
  await b.getByText("This assessment is open for editing in another tab or window.").waitFor();
  const c = await ctx.newPage();
  watch(c);
  await c.goto(base + "/profile");
  await c.getByText("This assessment is open for editing in another tab or window.").waitFor();
  check("a third tab also opens read-only", await c.getByLabel("Programme name").isDisabled());
  await p.getByLabel("Intended outcomes").fill("Typed just before closing");
  await p.close({ runBeforeUnload: true });
  await b.waitForFunction(() => !document.querySelector("#profile-programmeName")?.matches(":disabled"));
  check("when the editing tab closes, one waiting tab becomes editable",
    !(await b.getByText("open for editing in another tab").isVisible()));
  check("...and starts from the closing tab's last save", (await b.getByLabel("Intended outcomes").inputValue()) === "Typed just before closing");
  await c.waitForTimeout(500);
  check("...while the other waiting tab stays read-only", await c.getByLabel("Programme name").isDisabled());
  await b.getByLabel("Intended outcomes").fill("Typed in the second editor");
  await b.close({ runBeforeUnload: true });
  await c.waitForFunction(() => !document.querySelector("#profile-programmeName")?.matches(":disabled"));
  check("when that tab closes too, the last waiting tab becomes editable, with the latest save",
    (await c.getByLabel("Intended outcomes").inputValue()) === "Typed in the second editor");
  p = c;

  // ---------- Confirmations ----------
  await p.goto(base + "/");
  await p.getByRole("heading", { name: "Saved assessment" }).waitFor();
  const resetBtn = p.getByRole("button", { name: "Reset" });
  await resetBtn.click();
  const dlg = p.getByRole("alertdialog");
  check("Reset asks first, naming the assessment and its save time",
    (await dlg.isVisible()) && (await dlg.getByText(/PeKa Sihat, last saved/).isVisible()));
  check("confirmation box has an accessible description", !!(await dlg.getAttribute("aria-describedby")));
  await p.keyboard.press("Escape");
  check("Escape closes the box and returns focus to the button",
    (await dlg.count()) === 0 && (await resetBtn.evaluate((el) => el === document.activeElement)));
  check("Cancel/Escape keeps the saved assessment", (await saved(p))?.profile.programmeName === "PeKa Sihat");

  // A confirmation that becomes out of date (data changed elsewhere) closes and does nothing.
  await resetBtn.click();
  const other = await ctx.newPage();
  await other.goto(base + "/summary");
  await other.evaluate((k) => {
    const r = JSON.parse(localStorage.getItem(k));
    r.profile.programmeName = "Changed elsewhere";
    r.saveId = "changed-elsewhere-0001";
    localStorage.setItem(k, JSON.stringify(r));
  }, KEY);
  await p.getByText("The saved assessment changed while you were deciding").waitFor();
  check("out-of-date confirmation closes by itself", (await p.getByRole("alertdialog").count()) === 0);
  check("...and nothing was deleted", (await saved(p))?.profile.programmeName === "Changed elsewhere");
  await other.close();

  // ---------- Conflict with unsaved typing ----------
  await p.goto(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  await p.evaluate(() => { window.__failNow = true; });
  await p.getByLabel("Objectives").fill("Unsaved typing to keep");
  await p.getByText("Not saved: this browser's storage is full.").waitFor();
  check("save failure: clear error, no 'Saved'", !(await p.getByText(savedRe).isVisible()));
  check("save failure: unsaved changes listed", await p.getByText("Your unsaved changes").isVisible());
  let warned = false;
  p.once("dialog", async (d) => { warned = d.type() === "beforeunload"; await d.dismiss(); });
  await p.close({ runBeforeUnload: true });
  await new Promise((r) => setTimeout(r, 500));
  check("closing with unsaved changes shows the browser's 'Leave page?' warning", warned && !p.isClosed());
  await p.evaluate(() => { window.__failNow = false; });
  await p.getByRole("button", { name: "Try again" }).click();
  await p.getByText(savedRe).waitFor();
  check("'Try again' saves once storage works", (await saved(p)).profile.objectives === "Unsaved typing to keep");

  // Someone else writes while this tab has unsaved typing.
  await p.evaluate(() => { window.__failNow = true; });
  await p.getByLabel("Objectives").fill("Typed here, not saved");
  await p.getByText("Not saved: this browser's storage is full.").waitFor();
  const w = await ctx.newPage();
  await w.goto(base + "/summary");
  await w.evaluate((k) => {
    const r = JSON.parse(localStorage.getItem(k));
    r.saveId = "changed-elsewhere-0002";
    localStorage.setItem(k, JSON.stringify(r));
  }, KEY);
  await p.getByText("The saved assessment was changed somewhere else").waitFor();
  check("conflict: unsaved typing is listed for review", await p.getByText("Typed here, not saved").last().isVisible());
  await p.getByRole("button", { name: "Copy all" }).click();
  const clip = await p.evaluate(() => navigator.clipboard.readText());
  check("conflict: 'Copy all' copies the unsaved text", clip.includes("Objectives:\nTyped here, not saved"));
  await p.getByRole("button", { name: "Reload this page" }).click();
  check("conflict: Reload asks before discarding unsaved changes", await p.getByText("Discard your unsaved changes and reload?").isVisible());
  await p.getByRole("button", { name: "Cancel" }).click();
  check("conflict: other writer's data not overwritten", (await saved(p)).saveId === "changed-elsewhere-0002");
  await w.close();
  await p.evaluate(() => { window.__failNow = false; });
  await p.getByRole("button", { name: "Reload this page" }).click();
  await p.getByRole("button", { name: "Yes, discard and reload" }).click();
  await p.getByLabel("Programme name").waitFor();
  check("after confirmed reload: latest saved version shown", (await p.getByLabel("Objectives").inputValue()) === "Unsaved typing to keep");

  // ---------- Stale Reset / Start new while this tab has unsaved changes ----------
  for (const [label, button, yes] of [
    ["Reset", "Reset", "Yes, delete it"],
    ["Start new", "Start new assessment", "Yes, start new"],
  ]) {
    await p.goto(base + "/profile");
    await p.getByLabel("Programme name").waitFor();
    await p.evaluate(() => { window.__failNow = true; });
    await p.getByLabel("Objectives").fill(`Unsaved before stale ${label}`);
    await p.getByText("Not saved: this browser's storage is full.").waitFor();
    await p.getByRole("link", { name: "Measuring What Matters" }).click();
    await p.waitForURL(base + "/");
    await p.getByRole("button", { name: button }).click();
    check(`${label} with unsaved changes: the question mentions them`,
      await p.getByRole("alertdialog").getByText("This tab also has unsaved changes, which will be lost.").isVisible());
    const changedRaw = await p.evaluate((k) => {
      window.__failNow = false;
      const r = JSON.parse(localStorage.getItem(k));
      r.saveId = `changed-before-confirm-${Math.random()}`;
      localStorage.setItem(k, JSON.stringify(r)); // same tab: no storage event
      return localStorage.getItem(k);
    }, KEY);
    await p.getByRole("button", { name: yes }).click();
    await p.getByText("The saved assessment was changed somewhere else").waitFor();
    check(`stale ${label}: nothing replaced or deleted`, (await raw(p)) === changedRaw);
    check(`stale ${label}: unsaved changes kept and listed`,
      await p.getByText(`Unsaved before stale ${label}`).first().isVisible());
    await p.getByRole("button", { name: "Reload this page" }).click();
    await p.getByRole("button", { name: "Yes, discard and reload" }).click();
    await p.getByRole("heading", { name: "Saved assessment" }).waitFor();
  }

  // ---------- Reset, damaged and other-format data ----------
  await p.goto(base + "/");
  await p.getByRole("button", { name: "Reset" }).click();
  await p.getByRole("button", { name: "Yes, delete it" }).click();
  await p.getByText("There is no saved assessment in this browser.").waitFor();
  check("confirmed Reset deletes the saved assessment", (await saved(p)) === null);

  for (const [label, value, text] of [
    ["damaged", "{broken", "cannot be read"],
    ["other format", JSON.stringify({ version: 99, profile: {} }), "uses a format this version of the app cannot open"],
  ]) {
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, value]);
    await p.goto(base + "/");
    await p.getByText(text).waitFor();
    await p.goto(base + "/profile");
    await p.waitForTimeout(600);
    check(`${label} record: message shown, data left untouched`, (await raw(p)) === value);
  }
  await p.goto(base + "/");
  await p.getByRole("button", { name: "Delete the saved data" }).click();
  check("deleting damaged/other-format data asks first", await p.getByRole("alertdialog").isVisible());
  await p.getByRole("button", { name: "Yes, delete it" }).click();
  await p.getByText("There is no saved assessment in this browser.").waitFor();

  // ---------- Storage full on opening: still readable ----------
  await p.getByRole("button", { name: "Start new assessment" }).click();
  await p.waitForURL(base + "/profile");
  await p.getByLabel("Programme name").fill("PeKa Sihat");
  await p.getByText(savedRe).waitFor();
  // Open the same saved record in a fresh browser whose storage refuses all writes.
  const savedText = await raw(p);
  const full2 = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: KEY, value: savedText }] }] } });
  await full2.addInitScript(() => {
    Storage.prototype.setItem = function () { const e = new Error("full"); e.name = "QuotaExceededError"; throw e; };
  });
  const g = await full2.newPage();
  await g.goto(base + "/profile");
  await g.getByLabel("Programme name").waitFor();
  check("storage full on opening: saved assessment still opens",
    (await g.getByLabel("Programme name").inputValue()) === "PeKa Sihat" && (await g.getByText("not accepting new saves").isVisible()));
  await full2.close();

  // ---------- Browsers that cannot lock: view-only ----------
  const noLockMsg = "This browser cannot safely edit assessments. Please update to a current version of Chrome, Edge, Firefox or Safari.";
  for (const [label, script] of [
    ["no Web Locks", () => { Object.defineProperty(Navigator.prototype, "locks", { get: () => undefined, configurable: true }); }],
    ["lock request fails", () => { LockManager.prototype.request = function () { return Promise.reject(new Error("fail")); }; }],
  ]) {
    const emptyCtx = await browser.newContext();
    await emptyCtx.addInitScript(script);
    const e = await emptyCtx.newPage();
    await e.goto(base + "/");
    await e.getByText(noLockMsg).waitFor();
    check(`${label}: message shown even with no assessment, Start new disabled`,
      await e.getByRole("button", { name: "Start new assessment" }).isDisabled());
    await emptyCtx.close();
    const withData = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: KEY, value: savedText }] }] } });
    await withData.addInitScript(script);
    const v = await withData.newPage();
    await v.goto(base + "/profile");
    await v.getByText(noLockMsg).waitFor();
    check(`${label}: saved assessment viewable but read-only`,
      (await v.getByLabel("Programme name").inputValue()) === "PeKa Sihat" && (await v.getByLabel("Programme name").isDisabled()));
    await v.goto(base + "/");
    await v.getByRole("heading", { name: "Saved assessment" }).waitFor();
    check(`${label}: no Start new or Reset offered`,
      (await v.getByRole("button", { name: "Reset" }).count()) === 0 && (await v.getByRole("button", { name: "Start new assessment" }).count()) === 0);
    await withData.close();
  }

  // ---------- Storage blocked entirely ----------
  const blockedCtx = await browser.newContext();
  await blockedCtx.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("SecurityError"); } });
  });
  const bl = await blockedCtx.newPage();
  await bl.goto(base + "/");
  await bl.getByText("This browser is not allowing the app to open or save your work.").waitFor();
  check("storage blocked: clear message", true);
  await blockedCtx.close();

  // ---------- Ticket 3: existing programme data ----------
  await p.goto(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  check("Ticket 3: 'Coming soon' replaced by Existing programme data",
    (await p.getByRole("heading", { name: "Existing programme data" }).isVisible()) && (await p.getByText("Coming soon.").count()) === 0);
  const addInd = async (code, fields) => {
    await p.getByRole("button", { name: "Add indicator" }).click();
    const codeBox = p.locator('[id$="-code"]').last();
    await codeBox.waitFor();
    check(`new indicator: cursor starts in Code (${code})`, await codeBox.evaluate((el) => el === document.activeElement));
    await codeBox.fill(code);
    for (const [label, value] of fields) {
      const box = p.getByLabel(label, { exact: true }).last();
      if ((await box.evaluate((el) => el.tagName)) === "SELECT") await box.selectOption({ label: value });
      else await box.fill(value);
    }
  };
  await addInd("DEMO-01", [["Indicator", `Made-up indicator one ${MARK}`], ["Target", "95-110%"], ["Achievement", "102.5%"], ["Sustainability domain", "2. Financial Sustainability"], ["Key indicator", "Yes"], ["Target met?", "No data"]]);
  check("Level is blank for a manually added indicator", (await p.getByLabel("Level (GMEC Peringkat)").last().inputValue()) === "");
  check('"No data" is described as an evidence gap, not poor performance',
    await p.getByText('"No data" is an evidence gap, not a sign of poor performance.').first().isVisible());
  await p.getByRole("button", { name: "Done" }).click();
  check("compact list shows code, domain, key indicator and Target met?",
    (await p.locator("li").getByText("DEMO-01", { exact: true }).isVisible()) && (await p.getByText("No data (evidence gap)").isVisible()) &&
    (await p.getByText("2. Financial Sustainability").isVisible()));
  await addInd("DEMO-02", [["Indicator", "Made-up indicator two"], ["Target", "100%"], ["Target met?", "Yes"]]);
  check("only one indicator open at a time", (await p.locator('[id$="-details"]').count()) === 1);
  await p.locator("summary", { hasText: "Remarks" }).last().click();
  await p.getByLabel("Remarks").last().fill("Made-up remark");
  await p.getByLabel("Remarks").last().fill("");
  check("Remarks stay open after their text is cleared", await p.getByLabel("Remarks").last().isVisible());
  await p.getByRole("button", { name: "Done" }).click();

  // Expenditure: two periods.
  for (const [year, budget] of [["2024/2025", "RM 1,200,000"], ["2025", "RM 900,000"]]) {
    await p.getByRole("button", { name: "Add financial year / reporting period" }).click();
    const y = p.getByLabel("Financial year / Reporting period").last();
    await y.waitFor();
    await y.fill(year);
    await p.getByLabel("Budget allocated").last().fill(budget);
  }
  await p.getByLabel("Actual spending").first().fill("RM 980,000.50");
  await p.getByLabel("Of which OPEX").first().fill("0");

  // Edit one, remove one (asks first).
  await p.getByRole("button", { name: "Edit Indicator DEMO-02" }).click();
  await p.getByLabel("Target", { exact: true }).last().fill("90-100%");
  await p.getByRole("button", { name: "Done" }).click();
  await p.getByRole("button", { name: "Remove Indicator DEMO-02" }).click();
  check("removing an indicator asks first", await p.getByText("Remove Indicator DEMO-02?").isVisible());
  await p.getByRole("button", { name: "Cancel" }).click();
  check("Cancel keeps the indicator", await p.locator("li").getByText("DEMO-02", { exact: true }).first().isVisible());
  await p.getByRole("button", { name: "Remove Indicator DEMO-02" }).click();
  await p.getByRole("button", { name: "Yes, remove it" }).click();
  await p.getByRole("button", { name: "Remove Expenditure 2025" }).click();
  check("removing an expenditure row asks first", await p.getByText("Remove Expenditure 2025?").isVisible());
  await p.getByRole("button", { name: "Yes, remove it" }).click();
  await p.getByLabel("Available outcome evidence").fill("Made-up outcome evidence");
  await p.getByLabel("Source of the outcome evidence").fill("Made-up source");
  await p.getByText(savedRe).waitFor();

  await p.reload();
  await p.getByLabel("Programme name").waitFor();
  const t3 = await saved(p);
  check("after refresh: one indicator, exactly as typed",
    t3.indicators.length === 1 && t3.indicators[0].code === "DEMO-01" && t3.indicators[0].target === "95-110%" &&
    t3.indicators[0].achievement === "102.5%" && t3.indicators[0].domain === 2 && t3.indicators[0].keyIndicator === true &&
    t3.indicators[0].targetMet === "no_data" && t3.indicators[0].level === "");
  check("after refresh: one expenditure row, exactly as typed",
    t3.expenditure.length === 1 && t3.expenditure[0].year === "2024/2025" && t3.expenditure[0].budgetAllocated === "RM 1,200,000" &&
    t3.expenditure[0].actualSpending === "RM 980,000.50" && t3.expenditure[0].opex === "0" && t3.expenditure[0].capex === "");
  check("after refresh: outcome data kept", t3.outcomeEvidence === "Made-up outcome evidence" && t3.outcomeSource === "Made-up source");
  check("after refresh: list and expenditure shown on screen",
    (await p.locator("li").getByText("DEMO-01", { exact: true }).isVisible()) && (await p.getByLabel("Budget allocated").inputValue()) === "RM 1,200,000");
  const pageText = await p.locator("main").innerText();
  check("nothing is added up or calculated on the page", !/\btotal|\bsum\b|average|utili[sz]ation|\d+ of \d+/i.test(pageText));

  for (const [label, width] of [["tablet", 768], ["phone", 390]]) {
    await p.setViewportSize({ width, height: 1000 });
    await p.getByRole("button", { name: "Edit Indicator DEMO-01" }).click();
    const fits = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    check(`${label} width (${width}px): no sideways scrolling, editor open`, fits);
    await p.getByRole("button", { name: "Done" }).click();
  }
  await p.setViewportSize({ width: 1280, height: 800 });

  // Read-only second tab can view but not change.
  const ro = await ctx.newPage();
  await ro.goto(base + "/profile");
  await ro.getByText("This assessment is open for editing in another tab or window.").waitFor();
  check("read-only tab: no Add or Remove buttons",
    (await ro.getByRole("button", { name: "Add indicator" }).count()) === 0 && (await ro.getByRole("button", { name: /^Remove/ }).count()) === 0);
  await ro.getByRole("button", { name: "View Indicator DEMO-01" }).click();
  check("read-only tab: indicator details viewable but not editable",
    (await ro.getByLabel("Target", { exact: true }).inputValue()) === "95-110%" && (await ro.getByLabel("Target", { exact: true }).isDisabled()) &&
    (await ro.getByLabel("Budget allocated").isDisabled()) && (await ro.getByLabel("Available outcome evidence").isDisabled()));
  await ro.close();

  // Editing permission lost while a Remove question is open: it closes and nothing is removed.
  await p.getByRole("button", { name: "Remove Indicator DEMO-01" }).click();
  await p.getByText("Remove Indicator DEMO-01?").waitFor();
  const other3 = await ctx.newPage();
  await other3.goto(base + "/summary");
  await other3.evaluate((k) => {
    const r = JSON.parse(localStorage.getItem(k));
    r.saveId = "changed-elsewhere-0003";
    localStorage.setItem(k, JSON.stringify(r));
  }, KEY);
  await p.getByText("The saved assessment was changed somewhere else").waitFor();
  check("Remove question closes when editing permission is lost",
    (await p.getByText("Remove Indicator DEMO-01?").count()) === 0 && (await p.getByRole("button", { name: "Yes, remove it" }).count()) === 0);
  check("...and nothing was removed", (await saved(p)).indicators.length === 1);
  await other3.close();
  await p.getByRole("button", { name: "Reload this page" }).click();
  await p.getByLabel("Programme name").waitFor();

  // ---------- Ticket 4: import indicators from CSV (made-up file only) ----------
  const fileInput = p.locator('input[type="file"]');
  const before4 = await saved(p);
  const choose = (files) => fileInput.setInputFiles(files);
  await choose({ name: "photo.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0xd8, 0x00]) });
  await p.getByText("The file was not imported.").waitFor();
  check("import: a photo is rejected with the CSV UTF-8 message, nothing changed",
    (await p.getByText(/save it again as "CSV UTF-8/).isVisible()) && JSON.stringify((await saved(p)).indicators) === JSON.stringify(before4.indicators));
  const longTarget = "x".repeat(501);
  await choose({ name: "long.csv", mimeType: "text/csv", buffer: Buffer.from(
    `DIMENSI,PERINGKAT,CODE,INDIKATOR/PELAPORAN,FREKUENSI PELAPORAN,JENIS PEMANTAUAN,SASARAN\r\n1. Kewangan,PeKa Sihat,CTH-01,Contoh (rekaan),Tahunan,Indikator,${longTarget}\r\n`) });
  await p.getByText(/Row 2: SASARAN is too long \(501 characters; the limit is 500\)/).waitFor();
  check("import: a too-long value names the row and column; nothing shortened or changed",
    (await saved(p)).indicators.length === before4.indicators.length);

  await choose(SAMPLE_CSV);
  const q = p.getByRole("alertdialog");
  await q.getByText("Import 7 PeKa Sihat indicators?").waitFor();
  check("import question: counts kept and left-out rows",
    (await q.getByText(/7\s*PeKa Sihat indicators were found/).isVisible()) && (await q.getByText(/5\s*rows for other levels/).isVisible()));
  check("import question: says all current indicators (and team entries) will be replaced",
    await q.getByText(/replace all 1 current indicator.*remarks, sustainability domains, key indicator choices and "Target met\?" answers/).isVisible());
  check("import question: profile, expenditure and outcome evidence will not change",
    await q.getByText("The programme profile, expenditure and outcome evidence will not change.", { exact: false }).isVisible());
  await q.getByRole("button", { name: "Cancel" }).click();
  check("import: Cancel changes nothing", JSON.stringify((await saved(p)).indicators) === JSON.stringify(before4.indicators));

  // Safeguard: the list changes after the question appears -> question cancelled.
  await choose(SAMPLE_CSV);
  await p.getByText("Import 7 PeKa Sihat indicators?").waitFor();
  await p.getByRole("button", { name: "Edit Indicator DEMO-01" }).click();
  await p.getByLabel("Frequency").fill("Changed after the question appeared");
  await p.getByText(/the import was cancelled\. Nothing was replaced/).waitFor();
  check("import question cancelled when the indicator list changes; nothing replaced",
    (await p.getByRole("button", { name: "Yes, replace and import" }).count()) === 0);
  await p.getByRole("button", { name: "Done" }).click();
  await p.getByText(savedRe).waitFor();
  const beforeImport = await saved(p);

  await choose(SAMPLE_CSV);
  await p.getByRole("button", { name: "Yes, replace and import" }).click();
  await p.getByText("7 indicators imported. Please check each suggested sustainability domain.").waitFor();
  await p.getByText(savedRe).waitFor();
  const after4 = await saved(p);
  check("import: the 7 PeKa Sihat indicators replace the list (repeated codes kept)",
    JSON.stringify(after4.indicators.map((i) => i.code)) === JSON.stringify(["CTH-01", "CTH-02", "CTH-02", "CTH-04", "CTH-05", "CTH-06", "CTH-07"]));
  check("import: values exactly as written, incl. multi-line target with quotes",
    after4.indicators[2].target === "≥ 80% skor kepuasan" && after4.indicators[5].target === 'Sasaran "A": 100%,\ntertakluk kepada "semakan"' &&
    after4.indicators[1].level === "peka  sihat");
  check("import: no Syarikat, SPM, HSOP or SPIKPA rows", !after4.indicators.some((i) => /SY-|SPM|HSOP|SPIKPA/.test(i.code)));
  check("import: profile, expenditure and outcome evidence unchanged",
    JSON.stringify([after4.profile, after4.expenditure, after4.outcomeEvidence, after4.outcomeSource, after4.domains]) ===
    JSON.stringify([beforeImport.profile, beforeImport.expenditure, beforeImport.outcomeEvidence, beforeImport.outcomeSource, beforeImport.domains]));
  check("import: suggested domains are marked as suggested", (await p.getByText("(suggested)").count()) === 4);
  await p.getByRole("button", { name: "Edit Indicator CTH-01" }).click();
  await p.getByLabel("Sustainability domain").selectOption({ label: "1. Sustained Outcomes" });
  await p.getByRole("button", { name: "Done" }).click();
  await p.getByText(savedRe).waitFor();
  check("import: changing a suggested domain removes the 'suggested' mark",
    (await p.getByText("(suggested)").count()) === 3 && (await saved(p)).indicators[0].domainSuggested === false);
  await p.reload();
  await p.getByLabel("Programme name").waitFor();
  check("import: still there after refresh", (await saved(p)).indicators.length === 7 && (await p.locator("li").getByText("CTH-07", { exact: true }).isVisible()));
  const ro4 = await ctx.newPage();
  await ro4.goto(base + "/profile");
  await ro4.getByText("This assessment is open for editing in another tab or window.").waitFor();
  check("read-only tab: no Import button", (await ro4.getByRole("button", { name: "Import indicators from CSV" }).count()) === 0);
  await ro4.close();

  // ---------- Ticket 5: assessment pages (five domains) ----------
  const Q1 = [
    "Is there evidence that the programme achieves its intended outcomes?",
    "Are programme benefits and continuity of care sustained over time?",
    "Is the programme reaching its intended population equitably?",
  ];
  const OPTIONS = ["Supported by evidence", "Partially supported", "Not supported by evidence", "Insufficient evidence", "Not applicable"];
  await p.goto(base + "/assessment/1");
  await p.getByRole("heading", { name: "Domain 1 of 5: Sustained Outcomes" }).waitFor();
  await p.getByText("Question 1.1:").waitFor();
  check("domain page: the three guided questions, word for word from BRIEF.md",
    (await Promise.all(Q1.map((q, i) => p.getByText(`Question 1.${i + 1}: ${q}`).isVisible()))).every(Boolean));
  const radios = p.locator('input[name="q-1.1-response"]');
  check("domain page: all five response options as radio buttons, none pre-selected",
    (await radios.count()) === 5 &&
    (await Promise.all(OPTIONS.map((o) => p.getByRole("radio", { name: new RegExp(`^${o}`) }).first().isVisible()))).every(Boolean) &&
    (await p.locator('input[type="radio"]:checked').count()) === 0);
  check("domain page: 'Insufficient evidence' says an evidence gap is a finding, not poor performance",
    await p.getByText("An evidence gap is a finding, not a sign of poor performance.").first().isVisible());
  check("domain page: linked indicators at the top, as a starting point only",
    (await p.getByRole("heading", { name: "Indicators linked to this domain" }).isVisible()) &&
    (await p.getByText("A starting point only.", { exact: false }).isVisible()));
  check("domain page: Domain 1 shows its linked indicator (CTH-01)", await p.locator("#linked-indicators + p + ul").getByText("CTH-01").isVisible());

  await p.locator('input[name="q-1.1-response"][value="supported"]').check();
  await p.getByLabel("Supporting evidence").first().fill(`Made-up evidence from another source ${MARK}`);
  await p.locator('input[name="q-1.2-response"][value="insufficient"]').check();
  await p.getByLabel("Interpretation").nth(1).fill("Made-up interpretation");
  await p.getByText(savedRe).waitFor();
  check("progress count on the domain button: '2 of 3 questions answered'",
    await p.getByRole("link", { name: "Domain 1 · 2 of 3 questions answered" }).isVisible());

  await p.getByRole("link", { name: /^Domain 3/ }).click();
  await p.waitForURL(base + "/assessment/3");
  await p.getByRole("heading", { name: "Domain 3 of 5: Service Delivery and Capacity" }).waitFor();
  check("Domain 3: suggested domains are marked until reviewed", await p.getByText("Domain suggested, not yet reviewed").first().isVisible());
  check("Domain 3: CTH-01 (linked to Domain 1) is not shown", (await p.locator("#linked-indicators + p + ul").getByText("CTH-01").count()) === 0);
  await p.getByRole("link", { name: /^Domain 1/ }).click();
  await p.waitForURL(base + "/assessment/1");
  await p.getByText("Question 1.1:").waitFor();
  check("back on Domain 1: answers and notes are still there",
    (await p.locator('input[name="q-1.1-response"][value="supported"]').isChecked()) &&
    (await p.getByLabel("Supporting evidence").first().inputValue()) === `Made-up evidence from another source ${MARK}`);
  await p.reload();
  await p.getByText("Question 1.1:").waitFor();
  const d1 = (await saved(p)).domains["1"].answers;
  check("after refresh: Domain 1 answers saved exactly",
    d1["1.1"].response === "supported" && d1["1.2"].response === "insufficient" && d1["1.3"].response === null &&
    d1["1.2"].interpretation === "Made-up interpretation" && (await p.locator('input[name="q-1.2-response"][value="insufficient"]').isChecked()));
  await p.getByRole("button", { name: "Clear answer to question 1.2" }).click();
  await p.getByText(savedRe).waitFor();
  check("Clear answer returns the question to unanswered (1 of 3)",
    (await saved(p)).domains["1"].answers["1.2"].response === null && (await p.getByRole("link", { name: "Domain 1 · 1 of 3 questions answered" }).isVisible()));
  await p.locator('input[name="q-1.3-response"][value="not_applicable"]').check();
  await p.getByText(savedRe).waitFor();
  check("'Not applicable' counts as answered (2 of 3)", await p.getByRole("link", { name: "Domain 1 · 2 of 3 questions answered" }).isVisible());
  await p.getByLabel("Implementation challenges").fill("Made-up challenge");
  await p.getByLabel("Evidence gaps / missing information").fill("Made-up gap");
  await p.getByText(savedRe).waitFor();
  check("domain findings saved", (await saved(p)).domains["1"].challenges === "Made-up challenge" && (await saved(p)).domains["1"].evidenceGaps === "Made-up gap");
  const domainText = await p.locator("main").innerText();
  check("no score, total or percentage on the domain page",
    !/\bscore|\btotal|average|rating|\d+\s*%(?![^\n]*(Target|target))|of 15/i.test(domainText.replace(/95-110%|102\.5%|3%|<=5%|>=85%|≥ 80%|100%/g, "")));
  check("Previous on Domain 1 goes to the Programme profile",
    (await p.getByRole("link", { name: "← Previous: Programme profile" }).getAttribute("href")) === "/profile");
  await p.goto(base + "/assessment/5");
  await p.getByRole("heading", { name: "Domain 5 of 5: Data, Learning and Adaptation" }).waitFor();
  check("Next on Domain 5 goes to Summary", (await p.getByRole("link", { name: "Next: Summary →" }).getAttribute("href")) === "/summary");
  check("Domain 5: no linked indicators message", await p.getByText("No indicators are linked to this domain yet.").isVisible());
  await p.setViewportSize({ width: 768, height: 1000 });
  await p.goto(base + "/assessment/1");
  await p.getByText("Question 1.1:").waitFor();
  check("domain page at tablet width: no sideways scrolling", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await p.setViewportSize({ width: 1280, height: 800 });
  const ro5 = await ctx.newPage();
  await ro5.goto(base + "/assessment/1");
  await ro5.getByText("This assessment is open for editing in another tab or window.").waitFor();
  await ro5.getByText("Question 1.1:").waitFor();
  check("read-only tab: answers visible but radio buttons and notes locked",
    (await ro5.locator('input[name="q-1.1-response"][value="supported"]').isChecked()) &&
    (await ro5.locator('input[name="q-1.1-response"][value="supported"]').isDisabled()) &&
    (await ro5.getByLabel("Supporting evidence").first().isDisabled()));
  await ro5.close();

  // ---------- Ticket 6: PeKa Sihat demo (fictional) ----------
  const BANNER = "Demo: made-up PeKa Sihat example. Illustrative, not official MOH data.";
  await p.goto(base + "/");
  await p.getByRole("heading", { name: "Saved assessment" }).waitFor();
  await p.getByRole("button", { name: "Load PeKa Sihat demo" }).click();
  check("demo: asks before replacing existing work", await p.getByText("Load the PeKa Sihat demo?").isVisible());
  await p.getByRole("button", { name: "Cancel" }).click();
  check("demo: Cancel keeps the existing assessment", (await saved(p)).isDemo === false && (await p.getByText(BANNER).count()) === 0);

  // A question that is out of date (saved data changed meanwhile) replaces nothing.
  await p.getByRole("button", { name: "Load PeKa Sihat demo" }).click();
  const changed6 = await p.evaluate((k) => {
    const r = JSON.parse(localStorage.getItem(k));
    r.saveId = `changed-before-demo-${Math.random()}`;
    localStorage.setItem(k, JSON.stringify(r));
    return localStorage.getItem(k);
  }, KEY);
  await p.getByRole("button", { name: "Yes, load the demo" }).click();
  await p.getByText(/nothing was replaced or deleted/).waitFor();
  check("demo: an out-of-date question replaces nothing", (await raw(p)) === changed6);

  await p.getByRole("button", { name: "Load PeKa Sihat demo" }).click();
  await p.getByRole("button", { name: "Yes, load the demo" }).click();
  await p.waitForURL(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  const d6 = await saved(p);
  check("demo: loaded and saved, marked as demo, 10 DEMO indicators",
    d6.isDemo === true && d6.profile.programmeName === "PeKa Sihat (demo)" && d6.indicators.length === 10 &&
    (await p.getByLabel("Programme name").inputValue()) === "PeKa Sihat (demo)");
  for (const path of ["/", "/profile", "/assessment/1", "/assessment/2", "/assessment/3", "/assessment/4", "/assessment/5", "/summary", "/decision", "/report"]) {
    await p.goto(base + path);
    await p.getByText(BANNER).first().waitFor();
  }
  check("demo banner on every page", true);
  await p.goto(base + "/");
  await p.getByRole("heading", { name: "Saved assessment" }).waitFor();
  check("Home marks the saved assessment as Demo (made-up)", await p.getByText("Demo (made-up)").isVisible());
  await p.goto(base + "/assessment/1");
  await p.getByText("Question 1.1:").waitFor();
  check("demo Domain 1: linked DEMO-03 and DEMO-04, answers filled",
    (await p.locator("#linked-indicators + p + ul").getByText("DEMO-03").isVisible()) &&
    (await p.locator("#linked-indicators + p + ul").getByText("DEMO-04").isVisible()) &&
    (await p.locator('input[name="q-1.2-response"][value="not_supported"]').isChecked()));
  await p.goto(base + "/assessment/5");
  await p.getByText("Question 5.3:").waitFor();
  check("demo Domain 5: question 5.3 left unanswered; No data indicators shown as evidence gaps",
    (await p.locator('input[name="q-5.3-response"]:checked').count()) === 0 &&
    (await p.getByText("No data (evidence gap)").first().isVisible()));
  await p.goto(base + "/assessment/3");
  await p.getByText("Question 3.3:").waitFor();
  check("demo Domain 3: 3.3 Not applicable", await p.locator('input[name="q-3.3-response"][value="not_applicable"]').isChecked());
  await p.goto(base + "/assessment/2");
  await p.getByText("Question 2.1:").waitFor();
  const demo06 = p.locator("#linked-indicators + p + ul li", { hasText: "DEMO-06" });
  check("demo Domain 2: DEMO-06 is marked 'Domain suggested, not yet reviewed'", await demo06.getByText("Domain suggested, not yet reviewed").isVisible());
  const ro6 = await ctx.newPage();
  await ro6.goto(base + "/");
  await ro6.getByText("This assessment is open for editing in another tab or window.").waitFor();
  check("read-only tab: banner shown, no Load demo button",
    (await ro6.getByText(BANNER).isVisible()) && (await ro6.getByRole("button", { name: "Load PeKa Sihat demo" }).count()) === 0);
  await ro6.close();
  await p.goto(base + "/");
  await p.getByRole("button", { name: "Start new assessment" }).click();
  await p.getByRole("button", { name: "Yes, start new" }).click();
  await p.waitForURL(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  check("Start new after the demo: banner gone, ordinary assessment", (await p.getByText(BANNER).count()) === 0 && (await saved(p)).isDemo === false);
  await p.goto(base + "/");
  await p.getByRole("button", { name: "Reset" }).click();
  await p.getByRole("button", { name: "Yes, delete it" }).click();
  await p.getByText("There is no saved assessment in this browser.").waitFor();
  await p.getByRole("button", { name: "Load PeKa Sihat demo" }).click();
  await p.waitForURL(base + "/profile");
  await p.getByText(BANNER).waitFor();
  check("with no saved work, the demo loads straight away (nothing to replace)", (await saved(p)).isDemo === true);

  // ---------- Ticket 7: Summary (demo loaded) ----------
  const GROUPS = ["Strengths", "Areas for attention", "Concerns", "Evidence gaps", "Not applicable", "Incomplete"];
  await p.goto(base + "/summary");
  await p.getByRole("heading", { name: "Domain 1: Sustained Outcomes" }).waitFor();
  const domainHeads = await p.locator("main section section h2").allInnerTexts();
  check("summary: domains in order 1-5",
    JSON.stringify(domainHeads.slice(0, 5)) === JSON.stringify(["Domain 1: Sustained Outcomes", "Domain 2: Financial Sustainability",
      "Domain 3: Service Delivery and Capacity", "Domain 4: Institutional and Stakeholder Support", "Domain 5: Data, Learning and Adaptation"]));
  const sec = (d) => p.locator(`section[aria-labelledby="summary-d${d}"]`);
  let fixedOrder = true;
  for (const d of [1, 2, 3, 4, 5]) {
    const heads = (await sec(d).locator("h3").allInnerTexts()).filter((h) => GROUPS.includes(h));
    if (JSON.stringify(heads) !== JSON.stringify(GROUPS)) fixedOrder = false;
  }
  check("summary: every domain shows all six groups in the fixed order", fixedOrder);
  const s7d1 = await sec(1).innerText();
  const at = (x) => s7d1.indexOf(x);
  check("summary Domain 1: 1.1 Areas for attention, 1.2 Concerns, 1.3 Evidence gaps",
    at("Areas for attention\n") < at("Question 1.1") && at("Question 1.1") < at("Concerns\n") && at("Concerns\n") < at("Question 1.2") &&
    at("Question 1.2") < at("Evidence gaps\n") && at("Evidence gaps\n") < at("Question 1.3") && at("Question 1.3") < at("Not applicable\n"));
  check("summary Domain 1: counts labelled as counts, per domain",
    s7d1.includes("Number of questions: Strengths 0 · Areas for attention 1 · Concerns 1 · Evidence gaps 1 · Not applicable 0 · Incomplete 0") &&
    s7d1.includes("Yes 0 · Partly 1 · No 1 · No data 0 · Not yet chosen 0"));
  check("summary Domain 1: key indicators listed by name with their result",
    s7d1.includes("DEMO-03") && s7d1.includes("DEMO-04") && /Key indicators/.test(s7d1));
  const s7d3 = await sec(3).innerText();
  check("summary Domain 3: 3.3 under Not applicable, with its remark", s7d3.indexOf("Not applicable\n") < s7d3.indexOf("Question 3.3") && s7d3.includes("In this fictional example"));
  const s7d5 = await sec(5).innerText();
  check("summary Domain 5: 5.3 Incomplete; No data indicators under evidence gaps, with the finding wording",
    s7d5.indexOf("Incomplete\n") < s7d5.indexOf("Question 5.3") &&
    /Indicators with "No data"[\s\S]*DEMO-02[\s\S]*DEMO-10/.test(s7d5.slice(s7d5.indexOf("Evidence gaps\n"), s7d5.indexOf("Not applicable\n"))) &&
    s7d5.includes("An evidence gap is a finding, not a sign of poor performance."));
  // Compare one domain with its assessment page.
  const summaryEvidence = await sec(1).getByText(/^Screening reach met \(DEMO-01\)/).first().innerText();
  await p.goto(base + "/assessment/1");
  await p.getByText("Question 1.1:").waitFor();
  check("summary matches the assessment page (Domain 1, question 1.1 evidence)",
    summaryEvidence === (await p.getByLabel("Supporting evidence").first().inputValue()));
  await p.goto(base + "/summary");
  await sec(1).waitFor();
  const appText = (await p.locator("main h1, main h2, main h3, main dt, main section > p").allInnerTexts()).join(" | ");
  check("summary: no score, total, average, percentage, rating, ranking, verdict or overall label in the app's own text",
    !/score|total|average|percent|%|rating|rank|verdict|overall|mostly|strong|weak|at risk|good|poor perf(?!ormance\.)/i.test(appText.replace("It does not score, rate or rank the programme or any domain.", "")));
  const styles = await p.evaluate(() => {
    const secs = [...document.querySelectorAll('section[aria-labelledby^="summary-d"]')];
    const heads = secs.flatMap((s) => [...s.querySelectorAll("h3")]);
    return {
      sections: new Set(secs.map((s) => getComputedStyle(s).backgroundColor + getComputedStyle(s).borderColor)).size,
      heads: new Set(heads.map((h) => getComputedStyle(h).color + getComputedStyle(h).backgroundColor)).size,
    };
  });
  check("summary: neutral design, every domain and group styled the same (no traffic lights)", styles.sections === 1 && styles.heads === 1);
  await p.setViewportSize({ width: 768, height: 1000 });
  check("summary at tablet width: no sideways scrolling", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await p.setViewportSize({ width: 1280, height: 800 });

  // ---------- Ticket 8: Decision and recommendations ----------
  const NOTE8 = "This is a proposed recommendation. It does not replace professional judgement or authorised management decisions.";
  await p.goto(base + "/decision");
  await p.getByText(NOTE8).waitFor();
  check("decision (demo): the 'proposed recommendation' note is shown", true);
  check("decision (demo): Improve, justification, 5 recommendations and 4 next steps shown",
    (await p.locator('input[name="decision-option"][value="improve"]').isChecked()) &&
    (await p.locator("#decision-justification").inputValue()).startsWith("Screening reach and financial management") &&
    (await p.locator('textarea[id^="rec-"]').count()) === 5 && (await p.locator('textarea[id$="-action"]').count()) === 4);
  const gaps = await p.locator('section[aria-labelledby="evidence-gaps-reminder"]').innerText();
  check("decision reminder: evidence gaps per domain only (Insufficient evidence, No data, unanswered)",
    gaps.includes('Domain 5: Data, Learning and Adaptation\nNumber of questions answered "Insufficient evidence": 1 · Number of indicators marked "No data": 2 · Number of questions not yet answered: 1') &&
    gaps.includes("Assessment Summary"));
  check("decision reminder: no strengths, concerns, totals or verdict",
    !/strength|concern|area for attention|total|overall|score|verdict/i.test(gaps));
  check("decision: working descriptions shown as approved",
    (await p.getByText("Maintain the programme with targeted improvements to address identified findings.").isVisible()) &&
    (await p.getByText("Working descriptions for this toolkit, not official MOH definitions or decision criteria.").isVisible()));
  const before8 = (await saved(p)).decision;
  await p.getByRole("button", { name: "Clear choice" }).click();
  await p.getByText(savedRe).waitFor();
  const cleared = (await saved(p)).decision;
  check("Clear choice removes only the option; justification, recommendations and next steps kept",
    cleared.option === null && cleared.justification === before8.justification &&
    JSON.stringify(cleared.recommendations) === JSON.stringify(before8.recommendations) &&
    JSON.stringify(cleared.nextSteps) === JSON.stringify(before8.nextSteps));
  await p.locator('input[name="decision-option"][value="redesign"]').check();
  await p.getByText(savedRe).waitFor();
  check("changing the option keeps the other text", (await saved(p)).decision.justification === before8.justification);

  // Ticket 8 "How you'll check it", on a fresh assessment.
  await p.goto(base + "/");
  await p.getByRole("button", { name: "Start new assessment" }).click();
  await p.getByRole("button", { name: "Yes, start new" }).click();
  await p.waitForURL(base + "/profile");
  await p.goto(base + "/decision");
  await p.getByText(NOTE8).waitFor();
  check("new assessment: no option pre-selected, nothing filled in",
    (await p.locator('input[name="decision-option"]:checked').count()) === 0 && (await p.getByText("No option chosen yet.").isVisible()) &&
    (await p.getByText("No recommendations added yet.").isVisible()) && (await p.getByText("No next steps added yet.").isVisible()));
  check("justification guidance note shown",
    await p.getByText("Explain the rationale for the proposed option: the relevant findings, any evidence limitations, and wider considerations", { exact: false }).isVisible());
  await p.locator('input[name="decision-option"][value="improve"]').check();
  await p.locator("#decision-justification").fill(`Made-up justification ${MARK}`);
  for (const [action, who, when] of [["Made-up action one", "M&E officer", "Next quarter"], ["Made-up action two", "Programme manager", "Within 6 months"]]) {
    await p.getByRole("button", { name: "Add next step" }).click();
    const box = p.locator('textarea[id$="-action"]').last();
    check(`new next step: cursor starts in Action (${action})`, await box.evaluate((el) => el === document.activeElement));
    await box.fill(action);
    await p.getByLabel("Responsible (role or designation)").last().fill(who);
    await p.getByLabel("Timeframe").last().fill(when);
  }
  await p.getByRole("button", { name: "Add recommendation" }).click();
  await p.locator("#rec-0").fill("Made-up recommendation");
  await p.getByText(savedRe).waitFor();
  await p.reload();
  await p.getByText(NOTE8).waitFor();
  const d8 = (await saved(p)).decision;
  check("after refresh: Improve, justification, two next steps and the recommendation are still there",
    d8.option === "improve" && d8.justification === `Made-up justification ${MARK}` && d8.nextSteps.length === 2 &&
    d8.nextSteps[1].responsible === "Programme manager" && d8.recommendations[0] === "Made-up recommendation" &&
    (await p.locator('input[name="decision-option"][value="improve"]').isChecked()));
  await p.getByRole("button", { name: "Remove next step 1" }).click();
  check("removing a next step asks first", await p.getByText("Remove next step 1?").isVisible());
  await p.getByRole("button", { name: "Cancel" }).click();
  await p.getByRole("button", { name: "Remove next step 1" }).click();
  await p.getByRole("button", { name: "Yes, remove it" }).click();
  await p.getByText(savedRe).waitFor();
  check("confirmed removal removes only that next step", (await saved(p)).decision.nextSteps.map((x) => x.action).join() === "Made-up action two");
  await p.setViewportSize({ width: 768, height: 1000 });
  check("decision page at tablet width: no sideways scrolling", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await p.setViewportSize({ width: 1280, height: 800 });
  const ro8 = await ctx.newPage();
  await ro8.goto(base + "/decision");
  await ro8.getByText("This assessment is open for editing in another tab or window.").waitFor();
  await ro8.getByText(NOTE8).waitFor();
  check("read-only tab: decision visible but locked, no Add or Remove buttons",
    (await ro8.locator('input[name="decision-option"][value="improve"]').isChecked()) &&
    (await ro8.locator('input[name="decision-option"][value="improve"]').isDisabled()) &&
    (await ro8.getByRole("button", { name: "Add next step" }).count()) === 0 && (await ro8.getByRole("button", { name: /^Remove/ }).count()) === 0);
  await ro8.close();

  // ---------- Ticket 9: printable report (demo) ----------
  await p.goto(base + "/");
  await p.getByRole("button", { name: "Load PeKa Sihat demo" }).click();
  await p.getByRole("button", { name: "Yes, load the demo" }).click();
  await p.waitForURL(base + "/profile");
  await p.goto(base + "/report");
  await p.getByRole("heading", { name: "At a glance" }).waitFor();
  const h2s = await p.locator("article h2").allInnerTexts();
  check("report: sections in the approved order",
    JSON.stringify(h2s) === JSON.stringify(["At a glance", "Programme profile", "Existing programme data", "Assessment findings by domain", "Proposed decision", "Annex: Full indicator list"]));
  const rep = await p.locator("article").innerText();
  check("report: title followed by the programme name, produced date, illustrative and demo labels",
    rep.startsWith("This report reads your saved assessment") && rep.includes("Measuring What Matters: Sustainability Assessment Report\nPeKa Sihat (demo)") &&
    rep.includes("Report produced:") && rep.includes("Illustrative, not official MOH data") && rep.includes("Demo: made-up PeKa Sihat example."));
  const glance = await p.locator('section[aria-labelledby="r-glance"]').innerText();
  check("report At a glance: option with description, justification and next steps",
    glance.includes("Improve: Maintain the programme with targeted improvements to address identified findings.") &&
    glance.includes("Screening reach and financial management are satisfactory") && glance.includes("Set up routine quarterly reporting"));
  const existing = await p.locator('section[aria-labelledby="r-existing"]').innerText();
  check("report: key indicators only in the main section, expenditure exactly as entered, no totals",
    (await p.locator('section[aria-labelledby="r-existing"] li').count()) === 5 && existing.includes("RM 11,500,000") && !/total/i.test(existing));
  const annex = await p.locator('section[aria-labelledby="r-annex"]').innerText();
  check("report Annex: all 10 indicators grouped by domain, suggested domain marked",
    (await p.locator('section[aria-labelledby="r-annex"] li').count()) === 10 && annex.includes("Suggested, not yet reviewed") &&
    annex.indexOf("Domain 1: Sustained Outcomes") < annex.indexOf("Domain 5: Data, Learning and Adaptation") && annex.includes("Not linked to a domain"));
  check("report findings: grouped by domain like the Summary, with the proposed note in the decision section",
    (await p.locator('section[aria-labelledby="r-findings"] h3').count()) === 5 &&
    (await p.locator('section[aria-labelledby="r-decision"]').innerText()).includes(NOTE8));
  const repApp = (await p.locator("article h1, article h2, article h3, article h4, article dt, article th").allInnerTexts()).join(" | ");
  check("report: no score, total, percentage, rating, ranking or verdict in the app's own text",
    !/score|total|average|percent|rating|rank|verdict|overall/i.test(repApp));
  await p.emulateMedia({ media: "print" });
  const hidden = await p.evaluate(() => {
    const isHidden = (el) => !el || getComputedStyle(el).display === "none";
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Print / Save as PDF"));
    return {
      header: isHidden(document.querySelector("body > header")),
      steps: isHidden(document.querySelector('nav[aria-label="Assessment steps"]')),
      button: isHidden(btn?.parentElement),
      article: !isHidden(document.querySelector("article")),
    };
  });
  check("print mode: app header, step bar and buttons hidden; the report remains", hidden.header && hidden.steps && hidden.button && hidden.article);
  const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
  // A4 is 595 x 842 points; the PDF writes it as e.g. "594.95996 841.91998".
  const boxes = [...pdf.toString("latin1").matchAll(/\/MediaBox \[0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)\]/g)];
  check("report saves as an A4 PDF (every page A4 portrait)",
    pdf.length > 10000 && boxes.length > 1 && boxes.every((m) => Math.abs(+m[1] - 595) < 1 && Math.abs(+m[2] - 842) < 1));
  await p.emulateMedia({ media: "screen" });
  check("report: no sideways overflow at A4 print width", await p.evaluate(() => {
    const a = document.querySelector("article");
    return a.scrollWidth <= a.clientWidth + 1;
  }));

  // Ticket 9 must-fix: never print unsaved or conflicting data.
  await p.goto(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  await p.evaluate(() => { window.__failNow = true; });
  await p.getByLabel("Objectives").fill(`Unsaved text that must not be printed ${MARK}`);
  await p.getByText("Not saved: this browser's storage is full.").waitFor();
  await p.locator("body > header").getByRole("link", { name: "Report" }).click();
  await p.waitForURL(base + "/report");
  await p.getByText("Printing is not available.").waitFor();
  check("report with unsaved changes: Print / Save as PDF is switched off, with an explanation",
    (await p.getByRole("button", { name: "Print / Save as PDF" }).isDisabled()) && (await p.getByText(/some changes in this tab are not saved/).isVisible()));
  await p.emulateMedia({ media: "print" });
  const unsavedPdf = (await p.pdf({ preferCSSPageSize: true })).toString("latin1");
  const printedVisible = await p.evaluate(() => getComputedStyle(document.querySelector("article")).display !== "none");
  check("report with unsaved changes: printing anyway (Ctrl+P) shows only the notice, not the report",
    !printedVisible && (await p.getByText("This report was not printed because the assessment on screen had unsaved or conflicting changes.", { exact: false }).isVisible()));
  await p.emulateMedia({ media: "screen" });
  check("report with unsaved changes: the PDF is a single short notice page", (unsavedPdf.match(/\/Type\s*\/Page\b/g) ?? []).length === 1);
  await p.evaluate(() => { window.__failNow = false; });
  await p.getByRole("button", { name: "Try again" }).click();
  await p.getByText("Printing is not available.").waitFor({ state: "detached" });
  check("once saved, printing is available again", !(await p.getByRole("button", { name: "Print / Save as PDF" }).isDisabled()));
  // Conflict: another writer changes the saved assessment.
  const w9 = await ctx.newPage();
  await w9.goto(base + "/summary");
  await w9.evaluate((k) => {
    const r = JSON.parse(localStorage.getItem(k));
    r.saveId = "changed-elsewhere-0009";
    localStorage.setItem(k, JSON.stringify(r));
  }, KEY);
  await w9.close();
  await p.getByText(/saved assessment was changed in another tab or window, so what is shown here may not match it/).waitFor();
  check("report in conflict: Print / Save as PDF is switched off", await p.getByRole("button", { name: "Print / Save as PDF" }).isDisabled());
  await p.getByRole("button", { name: "Reload this page" }).click();
  if (await p.getByRole("button", { name: "Yes, discard and reload" }).count()) await p.getByRole("button", { name: "Yes, discard and reload" }).click();
  await p.getByRole("heading", { name: "At a glance" }).waitFor();
  check("after reload: the latest saved version can be printed", !(await p.getByRole("button", { name: "Print / Save as PDF" }).isDisabled()));

  // ---------- Ticket 10: draft file (demo) ----------
  const draftInput = () => p.locator('input[type="file"][accept=".json,application/json"]');
  await p.goto(base + "/");
  await p.getByRole("heading", { name: "Saved assessment" }).waitFor();
  check("draft file: the not-encrypted / MOH rules / one-person note is shown",
    await p.getByText("The draft file is not encrypted and contains the whole assessment.", { exact: false }).isVisible());
  const before10 = await saved(p);
  const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Download draft" }).click()]);
  const dlPath = await dl.path();
  const dlText = await readFile(dlPath, "utf8");
  check("Download draft: file name with file-safe programme name and local date and time",
    /^MWM-draft-PeKa-Sihat-demo-\d{4}-\d{2}-\d{2}-\d{4}\.json$/.test(dl.suggestedFilename()), dl.suggestedFilename());
  check("Download draft: the file is exactly the saved assessment", JSON.stringify(JSON.parse(dlText)) === JSON.stringify(before10));

  // Reset, then open the file: everything returns.
  await p.getByRole("button", { name: "Reset" }).click();
  await p.getByRole("button", { name: "Yes, delete it" }).click();
  await p.getByText("There is no saved assessment in this browser.").waitFor();
  await draftInput().setInputFiles(dlPath);
  await p.getByText("Open this draft file?").waitFor();
  check("Open draft asks first, showing the file's programme and that nothing is replaced",
    (await p.getByRole("alertdialog").getByText("PeKa Sihat (demo)").isVisible()) &&
    (await p.getByText("There is no saved assessment in this browser to replace.").isVisible()));
  await p.getByRole("button", { name: "Yes, open the draft" }).click();
  await p.waitForURL(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  const after10 = await saved(p);
  const strip = (r) => ({ ...r, saveId: "", lastSavedAt: "" });
  check("after opening: every input is back (indicators, expenditure, answers, decision), same assessment",
    JSON.stringify(strip(after10)) === JSON.stringify(strip(before10)) && after10.assessmentId === before10.assessmentId &&
    (await p.getByLabel("Programme name").inputValue()) === "PeKa Sihat (demo)");

  // A photo and a newer-version file are refused; nothing changes.
  await p.goto(base + "/");
  await p.getByRole("heading", { name: "Saved assessment" }).waitFor();
  const raw10 = await raw(p);
  await draftInput().setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0xff]) });
  await p.getByText("The draft file was not opened.").waitFor();
  check("a photo is refused with a clear message; nothing changes",
    (await p.getByText("not a Measuring What Matters draft file", { exact: false }).isVisible()) &&
    (await p.getByText("Your current work has not been changed.").isVisible()) && (await raw(p)) === raw10);
  await draftInput().setInputFiles({ name: "newer.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ ...before10, version: 2 })) });
  await p.getByText(/made with a newer version of the app/).waitFor();
  check("a newer-version draft is refused; nothing changes", (await raw(p)) === raw10);

  // With a saved assessment, opening asks first and Cancel keeps it.
  await draftInput().setInputFiles(dlPath);
  await p.getByText("Open this draft file?").waitFor();
  check("opening over saved work names what will be replaced and suggests downloading first",
    (await p.getByText(/This replaces the saved assessment for PeKa Sihat \(demo\)/).isVisible()) &&
    (await p.getByText("Tip: download your current draft first if you want to keep it.").isVisible()));
  await p.getByRole("button", { name: "Cancel" }).click();
  check("Cancel keeps the current assessment", (await raw(p)) === raw10);

  // Unsaved changes block the download.
  await p.goto(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  await p.evaluate(() => { window.__failNow = true; });
  await p.getByLabel("Objectives").fill("Unsaved text that must not be downloaded");
  await p.getByText("Not saved: this browser's storage is full.").waitFor();
  await p.getByRole("link", { name: "Measuring What Matters" }).click();
  await p.waitForURL(base + "/");
  await p.getByRole("heading", { name: "Saved assessment" }).waitFor();
  check("unsaved changes: Download draft and Open draft are switched off, with an explanation (must-fix 3)",
    (await p.getByRole("button", { name: "Download draft" }).isDisabled()) &&
    (await p.getByRole("button", { name: "Open draft" }).isDisabled()) &&
    (await p.getByText("Download and Open are not available while this tab has unsaved changes", { exact: false }).isVisible()));
  const rawUnsaved = await raw(p);
  await draftInput().setInputFiles(dlPath); // even if a file is chosen another way, nothing is replaced
  await p.getByText("The draft was not opened because this tab has unsaved changes", { exact: false }).waitFor();
  check("unsaved changes: choosing a draft anyway is refused; nothing replaced, typing kept",
    (await raw(p)) === rawUnsaved && (await p.getByRole("alertdialog").count()) === 0);
  await p.evaluate(() => { window.__failNow = false; });
  await p.getByRole("button", { name: "Try again" }).click();
  await p.getByText(savedRe).waitFor();
  check("once saved, Download draft and Open draft are available again",
    !(await p.getByRole("button", { name: "Download draft" }).isDisabled()) && !(await p.getByRole("button", { name: "Open draft" }).isDisabled()));

  // Must-fix 1: the size is checked before reading; reading failures are reported.
  const rawBeforeHuge = await raw(p);
  await draftInput().setInputFiles({ name: "huge.json", mimeType: "application/json", buffer: Buffer.alloc(16 * 1024 * 1024 + 1, 0x20) });
  await p.getByText("This file is too large (17 MB). A draft file is at most 16 MB.").waitFor();
  check("a file over 16 MB is refused before it is read; nothing changes", (await raw(p)) === rawBeforeHuge);
  const readFail = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: KEY, value: dlText }] }] } });
  await readFail.addInitScript(() => { Blob.prototype.arrayBuffer = () => Promise.reject(new Error("read failed")); });
  const rf = await readFail.newPage();
  await rf.goto(base + "/");
  await rf.getByRole("heading", { name: "Saved assessment" }).waitFor();
  await rf.locator('input[type="file"][accept=".json,application/json"]').setInputFiles(dlPath);
  await rf.getByText("The browser could not read this file. Please check the file and try again.").waitFor();
  check("if the browser cannot read the file, a clear message appears and nothing changes", (await rf.evaluate((k) => localStorage.getItem(k), KEY)) === dlText);
  await readFail.close();

  // A read-only tab can download but not open.
  const ro10 = await ctx.newPage();
  await ro10.goto(base + "/");
  await ro10.getByText("This assessment is open for editing in another tab or window.").waitFor();
  await ro10.getByRole("heading", { name: "Saved assessment" }).waitFor();
  check("read-only tab: Download draft available, Open draft not",
    (await ro10.getByRole("button", { name: "Download draft" }).isEnabled()) && (await ro10.getByRole("button", { name: "Open draft" }).count()) === 0);
  await ro10.close();

  // Damaged saved data: backup download, exactly as it is.
  await p.evaluate((k) => localStorage.setItem(k, "{broken saved data"), KEY);
  await p.reload();
  await p.getByText("cannot be read").waitFor();
  const [bk] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Download the saved data as it is" }).click()]);
  check("damaged data: 'Download the saved data as it is' gives an exact backup",
    /^MWM-saved-data-backup-\d{4}-\d{2}-\d{2}-\d{4}\.txt$/.test(bk.suggestedFilename()) && (await readFile(await bk.path(), "utf8")) === "{broken saved data");
  await p.getByRole("button", { name: "Delete the saved data" }).click();
  await p.getByRole("button", { name: "Yes, delete it" }).click();
  await p.getByText("There is no saved assessment in this browser.").waitFor();

  // ---------- Ticket 11: polish ----------
  await p.goto(base + "/");
  await p.getByRole("button", { name: "Load PeKa Sihat demo" }).click();
  await p.waitForURL(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  // Domain pages: key indicators first, Type shown.
  await p.goto(base + "/assessment/5");
  await p.getByText("Question 5.1:").waitFor();
  const d5codes = await p.locator("#linked-indicators + p + ul li").allInnerTexts();
  check("domain page: key indicators listed first (DEMO-10 before DEMO-02)", d5codes[0].includes("DEMO-10") && d5codes[1].includes("DEMO-02"));
  await p.goto(base + "/assessment/4");
  await p.getByText("Question 4.1:").waitFor();
  check("domain page: each indicator shows its Type (DEMO-08 Pelaporan)",
    (await p.locator("#linked-indicators + p + ul li", { hasText: "DEMO-08" }).innerText()).includes("Type: Pelaporan"));
  // Summary: unreviewed suggestion listed, Go to links.
  await p.goto(base + "/summary");
  await p.getByRole("heading", { name: "Domain 2: Financial Sustainability" }).waitFor();
  const s2 = await p.locator('section[aria-labelledby="summary-d2"]').innerText();
  check("summary: DEMO-06 listed as a suggested domain not yet reviewed (not key, not No data)",
    /Indicators with a suggested domain \(not yet reviewed\)[\s\S]*DEMO-06/.test(s2));
  await p.getByRole("navigation", { name: "Domains on this page" }).getByRole("link", { name: "Domain 4" }).click();
  check("summary: 'Go to' links jump to a domain section", p.url().endsWith("#summary-d4"));
  // Accept suggestion on Profile.
  await p.goto(base + "/profile");
  await p.getByRole("button", { name: "Edit Indicator DEMO-06" }).click();
  await p.getByRole("button", { name: "Accept suggestion" }).click();
  await p.getByText(savedRe).waitFor();
  const i06 = (await saved(p)).indicators.find((i) => i.code === "DEMO-06");
  check("Accept suggestion keeps the domain and removes the 'suggested' mark",
    i06.domain === 2 && i06.domainSuggested === false && (await p.getByRole("button", { name: "Accept suggestion" }).count()) === 0);
  await p.getByRole("button", { name: "Done" }).click();
  // Decision: focus after Clear choice; removing a recommendation (Cancel, then Yes).
  await p.goto(base + "/decision");
  await p.getByRole("button", { name: "Clear choice" }).click();
  await p.waitForFunction(() => document.activeElement?.id === "decision-option-continue");
  check("decision: after Clear choice, keyboard focus is on the options", true);
  const recsBefore = (await saved(p)).decision.recommendations;
  await p.getByRole("button", { name: "Remove recommendation 2" }).click();
  check("removing a recommendation asks first", await p.getByText("Remove recommendation 2?").isVisible());
  await p.getByRole("button", { name: "Cancel" }).click();
  check("Cancel keeps all recommendations", JSON.stringify((await saved(p)).decision.recommendations) === JSON.stringify(recsBefore));
  await p.getByRole("button", { name: "Remove recommendation 2" }).click();
  await p.getByRole("button", { name: "Yes, remove it" }).click();
  await p.getByText(savedRe).waitFor();
  check("confirmed removal removes only recommendation 2",
    JSON.stringify((await saved(p)).decision.recommendations) === JSON.stringify([recsBefore[0], ...recsBefore.slice(2)]));
  await p.locator("#decision-option-improve").check();
  await p.getByText(savedRe).waitFor();
  // Report: disclaimer in At a glance, privacy reminder, dash note, footer printed once at the end.
  await p.goto(base + "/report");
  await p.getByRole("heading", { name: "At a glance" }).waitFor();
  check("report: full disclaimer in At a glance",
    (await p.locator('section[aria-labelledby="r-glance"]').innerText()).includes(NOTE8));
  check("report: privacy reminder about printing destinations and copies",
    await p.getByText("a shared printer, a PDF saved to a shared or synced folder", { exact: false }).isVisible());
  check("report: note that a dash means not entered", await p.getByText("A dash (—) indicates information that has not been entered.").isVisible());
  await p.emulateMedia({ media: "print" });
  check("report: the footer line is also printed once at the end",
    await p.locator("article > p", { hasText: "Proposed recommendation, not an authorised decision." }).isVisible());
  await p.emulateMedia({ media: "screen" });

  // Report: "Report produced" is set at the moment of printing.
  {
    const demoText = await raw(p);
    const c = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: KEY, value: demoText }] }] } });
    const r = await c.newPage();
    await r.clock.install({ time: new Date(2027, 0, 15, 10, 30) });
    await r.goto(base + "/report");
    await r.getByRole("heading", { name: "At a glance" }).waitFor();
    const opened = await r.locator("header dl").innerText();
    await r.clock.setSystemTime(new Date(2027, 0, 15, 11, 45));
    await r.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    const printed = await r.locator("header dl").innerText();
    check("report: 'Report produced' is updated at the moment of printing",
      opened.includes("15 Jan 2027, 10:30") && printed.includes("15 Jan 2027, 11:45"), printed.split("\n").find((l) => l.startsWith("Report produced")));
    await c.close();
  }

  // Report: very long text stays inside the A4 width.
  {
    const long = (await saved(p));
    const word = "Panjang" + "x".repeat(300); // one very long unbroken "word"
    long.indicators[0].indicator = `${word} ${"long indicator name ".repeat(40)}`;
    long.indicators[0].remarks = word;
    long.domains["1"].answers["1.1"].evidence = `${word} ${"evidence ".repeat(400)}`;
    long.decision.nextSteps[0].action = `${word} ${"next step ".repeat(60)}`;
    long.saveId = "long-text-0001";
    const c = await browser.newContext({ viewport: { width: 703, height: 1000 }, storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: KEY, value: JSON.stringify(long) }] }] } });
    const r = await c.newPage();
    await r.goto(base + "/report");
    await r.getByRole("heading", { name: "At a glance" }).waitFor();
    await r.emulateMedia({ media: "print" });
    const overflow = await r.evaluate(() => {
      const a = document.querySelector("article");
      const right = a.getBoundingClientRect().right + 1;
      return [...a.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().right > right).length;
    });
    const pdfLong = await r.pdf({ preferCSSPageSize: true });
    check("report: very long evidence, names, remarks and next steps stay within the A4 width", overflow === 0 && pdfLong.length > 10000, `${overflow} elements overflow`);
    await c.close();
  }

  // CSV import: cannot-be-undone wording; read failure.
  await p.goto(base + "/profile");
  await p.getByLabel("Programme name").waitFor();
  await p.locator('input[type="file"][accept=".csv,text/csv"]').setInputFiles(SAMPLE_CSV);
  await p.getByRole("alertdialog").waitFor();
  check("CSV import question says replacing cannot be undone", await p.getByRole("alertdialog").getByText("This cannot be undone.").isVisible());
  await p.getByRole("button", { name: "Cancel" }).click();
  {
    const c = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: KEY, value: await raw(p) }] }] } });
    await c.addInitScript(() => { Blob.prototype.arrayBuffer = () => Promise.reject(new Error("read failed")); });
    const r = await c.newPage();
    await r.goto(base + "/profile");
    await r.getByLabel("Programme name").waitFor();
    await r.locator('input[type="file"][accept=".csv,text/csv"]').setInputFiles(SAMPLE_CSV);
    await r.getByText("The browser could not read this file. Please check the file and try again.").waitFor();
    check("CSV import: a clear message if the browser cannot read the file", true);
    await c.close();
  }

  // Draft files: a newer choice closes an earlier question; script-like content stays text.
  await p.goto(base + "/");
  await p.getByRole("heading", { name: "Saved assessment" }).waitFor();
  await draftInput().setInputFiles(dlPath);
  await p.getByText("Open this draft file?").waitFor();
  await draftInput().setInputFiles({ name: "photo2.jpg", mimeType: "image/jpeg", buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]) });
  await p.getByText("The draft file was not opened.").waitFor();
  check("draft: choosing another file closes the question about the earlier one", (await p.getByText("Open this draft file?").count()) === 0);
  {
    const evil = JSON.parse(dlText);
    evil.profile.objectives = '<img src=x onerror="window.__xss=1">';
    evil.indicators[0].indicator = '<script>window.__xss=2</script>';
    const c = await browser.newContext();
    const r = await c.newPage();
    await r.goto(base + "/");
    await r.getByText("There is no saved assessment in this browser.").waitFor();
    await r.locator('input[type="file"][accept=".json,application/json"]').setInputFiles({ name: "evil.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(evil)) });
    await r.getByRole("button", { name: "Yes, open the draft" }).click();
    await r.waitForURL(base + "/profile");
    await r.getByLabel("Objectives").waitFor();
    await r.goto(base + "/report");
    await r.getByRole("heading", { name: "At a glance" }).waitFor();
    check("draft: script-like content is shown as ordinary text and never runs",
      (await r.evaluate(() => window.__xss)) === undefined &&
      (await r.locator("article img").count()) === 0 &&
      (await r.locator("article").innerText()).includes('<img src=x onerror="window.__xss=1">'));
    await c.close();
  }

  // Accessibility (axe-core, developer-only) and keyboard use.
  {
    const c = await browser.newContext({ bypassCSP: true, storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: KEY, value: await raw(p) }] }] } });
    const r = await c.newPage();
    const pages = ["/", "/profile", "/assessment/1", "/assessment/5", "/summary", "/decision", "/report"];
    const problems = [];
    for (const path of pages) {
      await r.goto(base + path);
      await r.locator("main h1").first().waitFor();
      await r.waitForTimeout(300);
      if (path === "/profile") await r.getByRole("button", { name: "Edit Indicator DEMO-01" }).click();
      await r.addScriptTag({ path: AXE });
      const res = await r.evaluate(async () => {
        const out = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
        return out.violations.map((v) => `${v.id} (${v.impact}, ${v.nodes.length})`);
      });
      for (const v of res) problems.push(`${path}: ${v}`);
    }
    check("accessibility: no WCAG 2.1 A/AA problems found by axe-core on the main pages", problems.length === 0, problems.join("; "));
    // Keyboard only: reach and fill a field, choose a response with the arrow keys.
    await r.goto(base + "/profile");
    await r.getByLabel("Programme name").waitFor();
    let reached = false;
    for (let i = 0; i < 40 && !reached; i++) {
      await r.keyboard.press("Tab");
      reached = await r.evaluate(() => document.activeElement?.id === "profile-programmeName");
    }
    check("keyboard: Profile fields can be reached with Tab", reached);
    await r.goto(base + "/assessment/1");
    await r.getByText("Question 1.1:").waitFor();
    await r.locator('input[name="q-1.1-response"][value="partial"]').focus();
    await r.keyboard.press("ArrowRight");
    check("keyboard: arrow keys change the response", await r.locator('input[name="q-1.1-response"][value="not_supported"]').isChecked());
    await c.close();
  }

  // ---------- Nothing leaves the computer ----------
  const outside = net.filter((r) => !r.url.startsWith(base));
  const nonGet = net.filter((r) => r.method !== "GET");
  const leaks = net.filter((r) => (r.url + r.body).includes(MARK) || /PeKa|Made-up|95-110|1%2C200|Typed|rekaan|CTH-0|Kewangan/.test(r.url + r.body));
  check("no requests to outside addresses", outside.length === 0, outside.map((r) => r.url).join(" "));
  check("no POST or other non-GET requests", nonGet.length === 0, nonGet.map((r) => `${r.method} ${r.url}`).join(" "));
  check("no assessment text in any URL or request body", leaks.length === 0, leaks.map((r) => r.url).join(" "));
  check("nothing written to the console", consoleMsgs.filter((m) => !/404/.test(m)).length === 0, consoleMsgs.join(" | "));
  check(`network requests inspected: ${net.length}`, net.length > 0);
  await ctx.close();
} catch (e) {
  check("script ran to the end", false, String(e.message).split("\n")[0]);
} finally {
  await browser.close();
}

for (const [s, n, e] of results) console.log(`${s} - ${n}${e ? ` (${e})` : ""}`);
const failed = results.filter((r) => r[0] === "FAIL").length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
