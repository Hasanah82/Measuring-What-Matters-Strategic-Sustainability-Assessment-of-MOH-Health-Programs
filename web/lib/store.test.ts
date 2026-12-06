import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyAssessment, SCHEMA_VERSION, type Indicator } from "./assessment";
import type { LockState } from "./editLock";
import { STORAGE_KEY, type StorageLike } from "./storage";
import { AssessmentStore } from "./store";

/** An in-memory stand-in for the browser's local storage, shared by "tabs". */
class FakeStorage implements StorageLike {
  data = new Map<string, string>();
  writes = 0;
  failWrites: false | "quota" | "other" = false;
  failReads = false;
  getItem(k: string) {
    if (this.failReads) throw new Error("SecurityError");
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.failWrites === "quota") throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
    if (this.failWrites === "other") throw new Error("blocked");
    if (k === STORAGE_KEY) this.writes++;
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
  raw() {
    return this.data.get(STORAGE_KEY) ?? null;
  }
  saved() {
    const raw = this.raw();
    return raw ? JSON.parse(raw) : null;
  }
}

const T0 = new Date("2026-12-03T09:00:00.000Z");
let idCounter = 0;
const makeId = () => `id-${String(++idCounter).padStart(6, "0")}`;

function savedRecord(name = "PeKa Sihat") {
  const a = createEmptyAssessment(T0, makeId);
  a.profile.programmeName = name;
  a.lastSavedAt = T0.toISOString();
  return a;
}

/** One browser tab: a store, with the given lock state. */
function tab(storage: FakeStorage | null, access: LockState = "editing") {
  const store = new AssessmentStore(() => storage, { now: () => new Date(T0), makeId, delayMs: 400 });
  store.load();
  store.setAccess(access);
  return store;
}

let logSpies: ReturnType<typeof vi.spyOn>[] = [];
beforeEach(() => {
  vi.useFakeTimers();
  logSpies = (["log", "info", "warn", "error", "debug"] as const).map((m) =>
    vi.spyOn(console, m).mockImplementation(() => {}),
  );
});
afterEach(() => {
  // Assessment data must never be written to the console.
  for (const s of logSpies) expect(s).not.toHaveBeenCalled();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("loading never overwrites saved work", () => {
  it("loads an existing assessment without writing anything", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage);
    vi.runAllTimers();
    expect(s.getSnapshot().status).toBe("ready");
    expect(s.getSnapshot().record?.profile.programmeName).toBe("PeKa Sihat");
    expect(storage.writes).toBe(0);
  });

  it("does not save an empty record when nothing is saved yet", () => {
    const storage = new FakeStorage();
    const s = tab(storage);
    s.update((a) => (a.profile.programmeName = "ignored"));
    s.flush();
    vi.runAllTimers();
    expect(s.getSnapshot().status).toBe("empty");
    expect(storage.writes).toBe(0);
  });

  it("ignores changes made before loading or before the editing lock is known", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = new AssessmentStore(() => storage, { now: () => new Date(T0), makeId });
    s.update((a) => (a.profile.programmeName = "too early"));
    s.load(); // access still "checking"
    s.update((a) => (a.profile.programmeName = "still too early"));
    s.flush();
    expect(storage.writes).toBe(0);
    expect(s.getSnapshot().record?.profile.programmeName).toBe("PeKa Sihat");
  });
});

describe("auto-save", () => {
  it("saves shortly after a change, with a new save id, and only then shows Saved", () => {
    const storage = new FakeStorage();
    const original = savedRecord();
    storage.data.set(STORAGE_KEY, JSON.stringify(original));
    const s = tab(storage);
    s.update((a) => (a.profile.objectives = "Made-up objective"));
    expect(s.getSnapshot().save.kind).toBe("pending");
    expect(storage.writes).toBe(0);
    vi.advanceTimersByTime(400);
    expect(s.getSnapshot().save.kind).toBe("saved");
    expect(storage.saved().profile.objectives).toBe("Made-up objective");
    expect(storage.saved().saveId).not.toBe(original.saveId);
    expect(storage.saved().assessmentId).toBe(original.assessmentId);
  });

  it("saves the latest of several quick changes", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage);
    for (const v of ["P", "Pe", "PeK", "PeKa Sihat 2"]) s.update((a) => (a.profile.programmeName = v));
    vi.advanceTimersByTime(400);
    expect(storage.writes).toBe(1);
    expect(storage.saved().profile.programmeName).toBe("PeKa Sihat 2");
  });

  it("saves immediately when asked (tab hidden, closing or page change)", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage);
    s.update((a) => (a.profile.assessmentTeam = "M&E officer"));
    s.flush();
    expect(storage.saved().profile.assessmentTeam).toBe("M&E officer");
    expect(s.hasUnsavedChanges()).toBe(false);
  });

  it("keeps text figures exactly as typed through a save and reload", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage);
    s.update((a) => {
      a.expenditure.push({ id: "e1", year: "2025", budgetAllocated: "RM 1,200,000", actualSpending: "0", opex: "", capex: "n/a", source: "", remarks: "" });
      a.indicators.push({ id: "i1", code: "DEMO-01", indicator: "Made-up", level: "PeKa Sihat", gmecDimension: "", type: null, frequency: "", target: "95-110%", achievement: "", period: "", source: "", remarks: "", domain: null, domainSuggested: false, keyIndicator: null, targetMet: null });
    });
    s.flush();
    const r = tab(storage).getSnapshot().record!;
    expect(r.expenditure[0].budgetAllocated).toBe("RM 1,200,000");
    expect(r.expenditure[0].actualSpending).toBe("0");
    expect(r.expenditure[0].opex).toBe("");
    expect(r.indicators[0].target).toBe("95-110%");
    expect(r.indicators[0].targetMet).toBeNull();
  });
});

describe("only one tab can edit (editing lock)", () => {
  it("a waiting tab is read-only: no edits, saves, Start new or Reset", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const before = storage.raw();
    const b = tab(storage, "waiting");
    b.update((a) => (a.profile.programmeName = "from tab B"));
    b.flush();
    expect(b.startNew(b.currentToken())).toEqual({ ok: false, reason: "not-allowed" });
    expect(b.reset(b.currentToken())).toEqual({ ok: false, reason: "not-allowed" });
    expect(storage.raw()).toBe(before);
    expect(b.getSnapshot().record?.profile.programmeName).toBe("PeKa Sihat");
  });

  it("a waiting tab shows the editing tab's saves as they happen", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const a = tab(storage, "editing");
    const b = tab(storage, "waiting");
    a.update((r) => (r.profile.programmeOwner = "Made-up division"));
    a.flush();
    b.externalChange();
    expect(b.getSnapshot().record?.profile.programmeOwner).toBe("Made-up division");
  });

  it("when a waiting tab gets the lock, it starts from the latest saved version", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const a = tab(storage, "editing");
    const b = tab(storage, "waiting");
    a.update((r) => (r.profile.programmeOwner = "Saved by A before closing"));
    a.flush(); // A's last save as it closes; B was not told (no storage event yet)
    b.setAccess("editing");
    expect(b.getSnapshot().record?.profile.programmeOwner).toBe("Saved by A before closing");
    b.update((r) => (r.profile.implementingAgency = "Typed in B"));
    b.flush();
    expect(storage.saved().profile.programmeOwner).toBe("Saved by A before closing");
    expect(storage.saved().profile.implementingAgency).toBe("Typed in B");
  });
});

describe("browsers without the editing lock are view-only", () => {
  it("shows the saved assessment but cannot edit, save, start new or reset", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const before = storage.raw();
    const s = tab(storage, "unsupported");
    expect(s.getSnapshot().record?.profile.programmeName).toBe("PeKa Sihat");
    s.update((a) => (a.profile.programmeName = "changed"));
    s.flush();
    expect(s.startNew(s.currentToken())).toEqual({ ok: false, reason: "not-allowed" });
    expect(s.reset(s.currentToken())).toEqual({ ok: false, reason: "not-allowed" });
    expect(storage.raw()).toBe(before);
  });

  it("cannot start an assessment when none exists", () => {
    const storage = new FakeStorage();
    const s = tab(storage, "unsupported");
    expect(s.getSnapshot().status).toBe("empty");
    expect(s.startNew(s.currentToken())).toEqual({ ok: false, reason: "not-allowed" });
    expect(storage.raw()).toBeNull();
  });
});

describe("giving up the lock", () => {
  it("stops editing at once (before the lock is released), then cannot save", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    s.update((a) => (a.profile.objectives = "typed"));
    s.flush();
    const saved = storage.raw();
    s.revokeEditing();
    expect(s.getSnapshot().access).toBe("checking");
    s.update((a) => (a.profile.objectives = "after release"));
    s.flush();
    vi.runAllTimers();
    expect(storage.raw()).toBe(saved);
  });

  it("re-reads the latest saved version when the lock is granted again (as in React StrictMode)", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    s.revokeEditing(); // effect cleanup
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Saved meanwhile")));
    s.load(); // effect runs again: load is a no-op the second time
    s.setAccess("editing");
    expect(s.getSnapshot().record?.profile.programmeName).toBe("Saved meanwhile");
    s.update((a) => (a.profile.objectives = "now editing"));
    s.flush();
    expect(storage.saved().profile.objectives).toBe("now editing");
  });

  it("a pending auto-save does not fire after editing is revoked", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    s.update((a) => (a.profile.objectives = "pending"));
    s.revokeEditing();
    vi.advanceTimersByTime(1000);
    expect(storage.writes).toBe(0);
  });
});

describe("second layer: the saved-version check (even if two tabs both believed they could edit)", () => {
  it("simultaneous saves: the first wins, the second stops and keeps its typing", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const a = tab(storage, "editing");
    const b = tab(storage, "editing");
    a.update((r) => (r.profile.objectives = "Typed in A"));
    b.update((r) => (r.profile.objectives = "Typed in B"));
    a.flush();
    b.flush();
    expect(storage.saved().profile.objectives).toBe("Typed in A");
    expect(b.getSnapshot().status).toBe("conflict");
    expect(b.hasUnsavedChanges()).toBe(true);
    expect(b.unsavedChanges()).toEqual([{ label: "Objectives", value: "Typed in B" }]);
  });

  it("a different assessment saved by another tab is never overwritten, even with no other difference", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const a = tab(storage, "editing");
    const b = tab(storage, "editing");
    expect(b.startNew(b.currentToken()).ok).toBe(true); // B replaces it with a new assessment
    const replaced = storage.raw();
    a.update((r) => (r.profile.programmeName = "A keeps typing"));
    a.flush();
    expect(a.getSnapshot().status).toBe("conflict");
    expect(storage.raw()).toBe(replaced);
  });

  it("is told straight away when another tab changes the saved data", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const a = tab(storage, "editing");
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Other tab")));
    a.externalChange();
    expect(a.getSnapshot().status).toBe("conflict");
    a.update((r) => (r.profile.programmeName = "This tab"));
    a.flush();
    expect(storage.saved().profile.programmeName).toBe("Other tab");
  });

  it("stops saving if another tab deleted the assessment", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const a = tab(storage, "editing");
    storage.data.delete(STORAGE_KEY);
    a.update((r) => (r.profile.programmeName = "This tab"));
    a.flush();
    expect(a.getSnapshot().status).toBe("conflict");
    expect(storage.raw()).toBeNull();
  });
});

describe("Start new and Reset apply only to the exact version the user confirmed", () => {
  it("Start new replaces the confirmed assessment with a new one (new identity)", () => {
    const storage = new FakeStorage();
    const old = savedRecord();
    storage.data.set(STORAGE_KEY, JSON.stringify(old));
    const s = tab(storage);
    expect(s.startNew(s.currentToken()).ok).toBe(true);
    expect(storage.saved().profile.programmeName).toBe("");
    expect(storage.saved().assessmentId).not.toBe(old.assessmentId);
  });

  it("Reset deletes the confirmed assessment", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage);
    expect(s.reset(s.currentToken()).ok).toBe(true);
    expect(s.getSnapshot().status).toBe("empty");
    expect(storage.raw()).toBeNull();
  });

  it("a stale Reset (saved data changed after the box opened) deletes nothing", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    const token = s.currentToken(); // the box opens
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Changed elsewhere")));
    const before = s.getSnapshot().changeCount;
    expect(s.reset(token)).toEqual({ ok: false, reason: "changed" });
    expect(storage.saved().profile.programmeName).toBe("Changed elsewhere");
    expect(s.getSnapshot().record?.profile.programmeName).toBe("Changed elsewhere");
    expect(s.getSnapshot().changeCount).toBeGreaterThan(before);
  });

  it("a stale Start new replaces nothing", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    const token = s.currentToken();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Changed elsewhere")));
    expect(s.startNew(token)).toEqual({ ok: false, reason: "changed" });
    expect(storage.saved().profile.programmeName).toBe("Changed elsewhere");
  });

  it("a stale Reset with unsaved changes keeps them (conflict) instead of discarding them", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    storage.failWrites = "quota";
    s.update((a) => (a.profile.objectives = "Unsaved typing"));
    s.flush();
    const token = s.currentToken();
    storage.failWrites = false;
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Changed elsewhere")));
    expect(s.reset(token)).toEqual({ ok: false, reason: "changed" });
    expect(s.getSnapshot().status).toBe("conflict");
    expect(s.getSnapshot().record?.profile.objectives).toBe("Unsaved typing");
    expect(s.unsavedChanges()).toEqual([{ label: "Objectives", value: "Unsaved typing" }]);
    expect(storage.saved().profile.programmeName).toBe("Changed elsewhere");
  });

  it("a stale Start new with unsaved changes keeps them (conflict) instead of discarding them", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    storage.failWrites = "other";
    s.update((a) => (a.profile.objectives = "Unsaved typing"));
    s.flush();
    const token = s.currentToken();
    storage.failWrites = false;
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Changed elsewhere")));
    expect(s.startNew(token)).toEqual({ ok: false, reason: "changed" });
    expect(s.getSnapshot().status).toBe("conflict");
    expect(s.hasUnsavedChanges()).toBe(true);
    expect(storage.saved().profile.programmeName).toBe("Changed elsewhere");
  });

  it("an empty Home page cannot overwrite an assessment created meanwhile in another tab", () => {
    const storage = new FakeStorage();
    const s = tab(storage, "editing");
    expect(s.getSnapshot().status).toBe("empty");
    const created = JSON.stringify(savedRecord("Created in another tab"));
    storage.data.set(STORAGE_KEY, created);
    expect(s.startNew(s.currentToken())).toEqual({ ok: false, reason: "changed" });
    expect(storage.raw()).toBe(created);
    expect(s.getSnapshot().status).toBe("ready");
  });

  it("a damaged record is replaced only by a confirmed Start new or Reset", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, "{broken");
    const s = tab(storage);
    expect(storage.raw()).toBe("{broken");
    expect(s.startNew(s.currentToken()).ok).toBe(true);
    expect(s.getSnapshot().status).toBe("ready");
  });
});

describe("failures are reported, never hidden", () => {
  it("shows an error (not Saved) when the browser refuses to save, keeps the change, and lists it", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage);
    storage.failWrites = "quota";
    s.update((a) => (a.profile.objectives = "Made-up objective"));
    vi.advanceTimersByTime(400);
    expect(s.getSnapshot().save).toEqual({ kind: "error", reason: "full" });
    expect(s.getSnapshot().record?.profile.objectives).toBe("Made-up objective");
    expect(s.hasUnsavedChanges()).toBe(true);
    expect(s.unsavedChanges()).toEqual([{ label: "Objectives", value: "Made-up objective" }]);
    storage.failWrites = false;
    s.flush();
    expect(s.getSnapshot().save.kind).toBe("saved");
    expect(s.hasUnsavedChanges()).toBe(false);
  });

  it("opens a saved assessment even when storage is full (readable but not writable)", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    storage.failWrites = "quota";
    const s = tab(storage);
    expect(s.getSnapshot().status).toBe("ready");
    expect(s.getSnapshot().writable).toBe(false);
    expect(s.getSnapshot().record?.profile.programmeName).toBe("PeKa Sihat");
  });

  it("reports storage that cannot be read at all", () => {
    expect(tab(null).getSnapshot().status).toBe("unavailable");
    const fake = new FakeStorage();
    fake.failReads = true;
    expect(tab(fake).getSnapshot().status).toBe("unavailable");
  });

  it("discarding unsaved changes is a separate, explicit step", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage);
    storage.failWrites = "other";
    s.update((a) => (a.profile.objectives = "Not saved"));
    s.flush();
    expect(s.hasUnsavedChanges()).toBe(true);
    s.discardUnsaved();
    expect(s.hasUnsavedChanges()).toBe(false);
  });
});

describe("damaged and other-format records are kept, not deleted", () => {
  it.each([
    ["not JSON", "{this is not json"],
    ["wrong shape", JSON.stringify({ version: SCHEMA_VERSION, hello: 1 })],
    ["no version", JSON.stringify({ profile: {} })],
  ])("reports a damaged record (%s) and leaves it untouched", (_label, raw) => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, raw);
    const s = tab(storage);
    s.update((a) => (a.profile.programmeName = "x"));
    s.flush();
    vi.runAllTimers();
    expect(s.getSnapshot().status).toBe("damaged");
    expect(storage.raw()).toBe(raw);
    expect(storage.writes).toBe(0);
  });

  it.each([SCHEMA_VERSION + 1, 0])("reports a record in another format (version %i) and leaves it untouched", (v) => {
    const storage = new FakeStorage();
    const raw = JSON.stringify({ ...savedRecord(), version: v });
    storage.data.set(STORAGE_KEY, raw);
    const s = tab(storage);
    expect(s.getSnapshot().status).toBe("unsupported");
    expect(s.getSnapshot().unsupportedVersion).toBe(v);
    expect(storage.raw()).toBe(raw);
  });
});

describe("replacing the indicator list (CSV import)", () => {
  const imported = (): Indicator[] => [
    { id: "imp-1", code: "CTH-01", indicator: "Imported (made-up)", level: "2. PeKa B40", gmecDimension: "1. Kewangan", type: "Indikator" as const, frequency: "", target: "3%", achievement: "", period: "", source: "", remarks: "", domain: 2 as const, domainSuggested: true, keyIndicator: null, targetMet: null },
  ];

  function withData() {
    const storage = new FakeStorage();
    const r = savedRecord();
    r.profile.objectives = "Made-up objective";
    r.expenditure.push({ id: "e1", year: "2024", budgetAllocated: "RM 1,200,000", actualSpending: "", opex: "", capex: "", source: "", remarks: "" });
    r.outcomeEvidence = "Made-up evidence";
    r.indicators.push({ id: "m1", code: "MANUAL-1", indicator: "Manual (made-up)", level: "", gmecDimension: "", type: null, frequency: "", target: "", achievement: "", period: "", source: "", remarks: "note", domain: 5, domainSuggested: false, keyIndicator: true, targetMet: "yes" });
    storage.data.set(STORAGE_KEY, JSON.stringify(r));
    return { storage, s: tab(storage, "editing") };
  }

  it("replaces only the indicators; profile, expenditure, outcome evidence and domains are unchanged", () => {
    const { storage, s } = withData();
    const before = storage.saved();
    expect(s.replaceIndicators(imported(), s.indicatorsToken())).toEqual({ ok: true });
    s.flush();
    const after = storage.saved();
    expect(after.indicators.map((i: { code: string }) => i.code)).toEqual(["CTH-01"]);
    for (const k of ["profile", "expenditure", "outcomeEvidence", "outcomeSource", "domains", "decision", "assessmentId"]) {
      expect(after[k]).toEqual(before[k]);
    }
  });

  it("does nothing if the indicator list changed after the question appeared", () => {
    const { storage, s } = withData();
    const token = s.indicatorsToken();
    s.update((a) => (a.indicators[0].remarks = "changed meanwhile"));
    expect(s.replaceIndicators(imported(), token)).toEqual({ ok: false, reason: "changed" });
    s.flush();
    expect(storage.saved().indicators[0].remarks).toBe("changed meanwhile");
  });

  it("does nothing if editing permission was lost", () => {
    const { storage, s } = withData();
    const token = s.indicatorsToken();
    s.revokeEditing();
    expect(s.replaceIndicators(imported(), token)).toEqual({ ok: false, reason: "not-allowed" });
    expect(storage.saved().indicators[0].code).toBe("MANUAL-1");
  });

  it("does nothing if the result would not be a valid assessment", () => {
    const { storage, s } = withData();
    const bad = [{ ...imported()[0], target: "x".repeat(501) }];
    expect(s.replaceIndicators(bad, s.indicatorsToken())).toEqual({ ok: false, reason: "invalid" });
    expect(s.getSnapshot().record?.indicators[0].code).toBe("MANUAL-1");
    expect(storage.writes).toBe(0);
  });
});

describe("loading the PeKa Sihat demo", () => {
  it("replaces an empty browser with the demo, saved and marked as demo", () => {
    const storage = new FakeStorage();
    const s = tab(storage, "editing");
    expect(s.loadDemo(s.currentToken())).toEqual({ ok: true });
    expect(storage.saved().isDemo).toBe(true);
    expect(storage.saved().indicators).toHaveLength(10);
  });

  it("replaces existing work only for the exact version confirmed", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    const token = s.currentToken();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Changed elsewhere")));
    expect(s.loadDemo(token)).toEqual({ ok: false, reason: "changed" });
    expect(storage.saved().profile.programmeName).toBe("Changed elsewhere");
  });

  it("keeps unsaved typing (conflict) instead of discarding it", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    storage.failWrites = "quota";
    s.update((a) => (a.profile.objectives = "Unsaved typing"));
    s.flush();
    const token = s.currentToken();
    storage.failWrites = false;
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Changed elsewhere")));
    expect(s.loadDemo(token)).toEqual({ ok: false, reason: "changed" });
    expect(s.getSnapshot().status).toBe("conflict");
    expect(s.getSnapshot().record?.profile.objectives).toBe("Unsaved typing");
  });

  it("is not possible from a read-only tab", () => {
    const storage = new FakeStorage();
    const s = tab(storage, "waiting");
    expect(s.loadDemo(s.currentToken())).toEqual({ ok: false, reason: "not-allowed" });
    expect(storage.raw()).toBeNull();
  });

  it("Start new afterwards gives an ordinary (non-demo) assessment", () => {
    const storage = new FakeStorage();
    const s = tab(storage, "editing");
    s.loadDemo(s.currentToken());
    s.startNew(s.currentToken());
    expect(storage.saved().isDemo).toBe(false);
  });
});

describe("opening a draft file", () => {
  const draft = () => {
    const d = savedRecord("Opened from a draft file");
    d.assessmentId = "draft-assessment-0001";
    d.saveId = "draft-save-0001";
    return d;
  };

  it("replaces the confirmed version, keeps the assessment's identity and gives a fresh save stamp", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    expect(s.openDraft(draft(), s.currentToken())).toEqual({ ok: true });
    const saved = storage.saved();
    expect(saved.profile.programmeName).toBe("Opened from a draft file");
    expect(saved.assessmentId).toBe("draft-assessment-0001");
    expect(saved.saveId).not.toBe("draft-save-0001");
  });

  it("an out-of-date question replaces nothing; unsaved typing is kept", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    storage.failWrites = "quota";
    s.update((a) => (a.profile.objectives = "Unsaved typing"));
    s.flush();
    const token = s.currentToken();
    storage.failWrites = false;
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Changed elsewhere")));
    // Must-fix 3: unsaved typing blocks opening before anything else is checked.
    expect(s.openDraft(draft(), token)).toEqual({ ok: false, reason: "unsaved" });
    expect(s.getSnapshot().status).toBe("conflict");
    expect(s.getSnapshot().record?.profile.objectives).toBe("Unsaved typing");
    expect(storage.saved().profile.programmeName).toBe("Changed elsewhere");
  });

  it("is not possible from a read-only tab, which can still read the saved text", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "waiting");
    expect(s.openDraft(draft(), s.currentToken())).toEqual({ ok: false, reason: "not-allowed" });
    expect(s.savedText()).toBe(storage.raw());
  });
});

describe("Open draft never replaces unsaved or conflicting work (Ticket 10 must-fix 3)", () => {
  const draft = () => {
    const d = savedRecord("Opened from a draft file");
    d.assessmentId = "draft-assessment-0002";
    return d;
  };

  it("refuses while saving has failed (unsaved changes), even for the confirmed version", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    storage.failWrites = "quota";
    s.update((a) => (a.profile.objectives = "Unsaved typing"));
    s.flush();
    const before = storage.raw();
    expect(s.openDraft(draft(), s.currentToken())).toEqual({ ok: false, reason: "unsaved" });
    expect(storage.raw()).toBe(before);
    expect(s.getSnapshot().record?.profile.objectives).toBe("Unsaved typing");
    expect(s.hasUnsavedChanges()).toBe(true);
  });

  it("refuses while in conflict", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Changed elsewhere")));
    s.externalChange();
    expect(s.getSnapshot().status).toBe("conflict");
    expect(s.openDraft(draft(), s.currentToken())).toEqual({ ok: false, reason: "unsaved" });
    expect(storage.saved().profile.programmeName).toBe("Changed elsewhere");
  });

  it("saves pending typing first; if that works, the draft opens", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    const s = tab(storage, "editing");
    s.update((a) => (a.profile.objectives = "Typed, not yet auto-saved"));
    const token = s.currentToken();
    // The pending save happens inside openDraft, which changes the stored version: the
    // question the user answered was about the version before that save, so it is refused.
    expect(s.openDraft(draft(), token)).toEqual({ ok: false, reason: "changed" });
    expect(storage.saved().profile.objectives).toBe("Typed, not yet auto-saved");
    // Asked again (about the saved version), it opens.
    expect(s.openDraft(draft(), s.currentToken())).toEqual({ ok: true });
    expect(storage.saved().assessmentId).toBe("draft-assessment-0002");
  });
});

describe("Ticket 11: failed replacement writes change nothing", () => {
  it.each(["startNew", "loadDemo", "openDraft"] as const)("%s: if the browser refuses to save, the saved and on-screen assessment are kept", (action) => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Kept")));
    const s = tab(storage, "editing");
    const before = storage.raw();
    storage.failWrites = "quota";
    const token = s.currentToken();
    const draft = { ...savedRecord("From a draft"), assessmentId: "draft-assessment-0003" };
    const result = action === "openDraft" ? s.openDraft(draft, token) : s[action](token);
    expect(result).toEqual({ ok: false, reason: "full" });
    expect(storage.raw()).toBe(before);
    expect(s.getSnapshot().record?.profile.programmeName).toBe("Kept");
    expect(s.getSnapshot().save).toEqual({ kind: "error", reason: "full" });
  });

  it("Reset that cannot remove the saved data reports it and keeps the assessment", () => {
    const storage = new FakeStorage();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Kept")));
    const s = tab(storage, "editing");
    storage.removeItem = () => {
      throw new Error("blocked");
    };
    expect(s.reset(s.currentToken())).toEqual({ ok: false, reason: "unavailable" });
    expect(storage.saved().profile.programmeName).toBe("Kept");
    expect(s.getSnapshot().status).toBe("ready");
  });
});

