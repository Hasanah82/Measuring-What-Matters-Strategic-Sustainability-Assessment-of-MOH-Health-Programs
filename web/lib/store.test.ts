import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyAssessment, SCHEMA_VERSION } from "./assessment";
import { STORAGE_KEY, type StorageLike } from "./storage";
import { AssessmentStore } from "./store";

/** An in-memory stand-in for the browser's local storage. */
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
    this.writes++;
    this.data.set(k, v);
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
  saved() {
    const raw = this.data.get(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  }
}

const T0 = new Date("2026-12-03T09:00:00.000Z");

function savedRecord(name = "PeKa Sihat", revision = 3) {
  const a = createEmptyAssessment(T0);
  a.profile.programmeName = name;
  a.revision = revision;
  a.lastSavedAt = T0.toISOString();
  return a;
}

function setup(storage: StorageLike | null = new FakeStorage()) {
  const store = new AssessmentStore(() => storage, { now: () => new Date(T0), delayMs: 400 });
  return { store, storage: storage as FakeStorage };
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
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.load();
    vi.runAllTimers();
    expect(store.getSnapshot().status).toBe("ready");
    expect(store.getSnapshot().record?.profile.programmeName).toBe("PeKa Sihat");
    expect(storage.writes).toBe(0);
  });

  it("does not save an empty record when nothing is saved yet", () => {
    const { store, storage } = setup();
    store.load();
    store.update((a) => (a.profile.programmeName = "ignored"));
    store.flush();
    vi.runAllTimers();
    expect(store.getSnapshot().status).toBe("empty");
    expect(storage.writes).toBe(0);
  });

  it("ignores changes made before loading has finished", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.update((a) => (a.profile.programmeName = "too early"));
    store.flush();
    expect(storage.writes).toBe(0);
    store.load();
    expect(store.getSnapshot().record?.profile.programmeName).toBe("PeKa Sihat");
  });
});

describe("auto-save", () => {
  it("saves shortly after a change, and only then shows Saved", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.load();
    store.update((a) => (a.profile.objectives = "Made-up objective"));
    expect(store.getSnapshot().save.kind).toBe("pending");
    expect(storage.writes).toBe(0);
    vi.advanceTimersByTime(400);
    expect(store.getSnapshot().save.kind).toBe("saved");
    expect(storage.saved().profile.objectives).toBe("Made-up objective");
    expect(storage.saved().revision).toBe(4);
  });

  it("saves the latest of several quick changes", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.load();
    for (const v of ["P", "Pe", "PeK", "PeKa Sihat 2"]) store.update((a) => (a.profile.programmeName = v));
    vi.advanceTimersByTime(400);
    expect(storage.writes).toBe(1);
    expect(storage.saved().profile.programmeName).toBe("PeKa Sihat 2");
  });

  it("saves immediately when asked (tab hidden, closing or page change)", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.load();
    store.update((a) => (a.profile.assessmentTeam = "Made-up team"));
    store.flush();
    expect(storage.saved().profile.assessmentTeam).toBe("Made-up team");
    expect(store.hasUnsavedChanges()).toBe(false);
  });

  it("keeps text figures exactly as typed through a save and reload", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.load();
    store.update((a) => {
      a.expenditure.push({ id: "e1", year: "2025", budgetAllocated: "RM 1,200,000", actualSpending: "0", opex: "", capex: "n/a", source: "", remarks: "" });
      a.indicators.push({ id: "i1", code: "DEMO-01", indicator: "Made-up", level: "PeKa Sihat", gmecDimension: "", type: null, frequency: "", target: "95-110%", achievement: "", period: "", source: "", remarks: "", domain: null, domainSuggested: false, keyIndicator: null, targetMet: null });
    });
    store.flush();
    const again = setup(storage).store;
    again.load();
    const r = again.getSnapshot().record!;
    expect(r.expenditure[0].budgetAllocated).toBe("RM 1,200,000");
    expect(r.expenditure[0].actualSpending).toBe("0");
    expect(r.expenditure[0].opex).toBe("");
    expect(r.indicators[0].target).toBe("95-110%");
    expect(r.indicators[0].targetMet).toBeNull();
  });
});

describe("storage failures are reported, never hidden", () => {
  it("shows an error (not Saved) when the browser refuses to save, and keeps the change", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.load();
    storage.failWrites = "quota";
    store.update((a) => (a.profile.objectives = "Made-up objective"));
    vi.advanceTimersByTime(400);
    expect(store.getSnapshot().save).toEqual({ kind: "error", reason: "full" });
    expect(store.getSnapshot().record?.profile.objectives).toBe("Made-up objective");
    expect(store.hasUnsavedChanges()).toBe(true);
    // Once storage works again, the next save succeeds.
    storage.failWrites = false;
    store.flush();
    expect(store.getSnapshot().save.kind).toBe("saved");
    expect(storage.saved().profile.objectives).toBe("Made-up objective");
  });

  it("reports blocked storage on load", () => {
    const { store } = setup(null);
    store.load();
    expect(store.getSnapshot().status).toBe("unavailable");
    expect(store.startNew().ok).toBe(false);
  });

  it("reports storage that cannot be read", () => {
    const fake = new FakeStorage();
    fake.failReads = true;
    const { store } = setup(fake);
    store.load();
    expect(store.getSnapshot().status).toBe("unavailable");
  });
});

describe("damaged and unsupported records are kept, not deleted", () => {
  it.each([
    ["not JSON", "{this is not json"],
    ["wrong shape", JSON.stringify({ version: SCHEMA_VERSION, hello: 1 })],
    ["no version", JSON.stringify({ profile: {} })],
  ])("reports a damaged record (%s) and leaves it untouched", (_label, raw) => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, raw);
    store.load();
    store.update((a) => (a.profile.programmeName = "x"));
    store.flush();
    vi.runAllTimers();
    expect(store.getSnapshot().status).toBe("damaged");
    expect(storage.data.get(STORAGE_KEY)).toBe(raw);
    expect(storage.writes).toBe(0);
  });

  it("reports a record from a newer version and leaves it untouched", () => {
    const { store, storage } = setup();
    const raw = JSON.stringify({ ...savedRecord(), version: SCHEMA_VERSION + 1 });
    storage.data.set(STORAGE_KEY, raw);
    store.load();
    expect(store.getSnapshot().status).toBe("unsupported");
    expect(store.getSnapshot().unsupportedVersion).toBe(SCHEMA_VERSION + 1);
    expect(storage.data.get(STORAGE_KEY)).toBe(raw);
  });
});

describe("replacing and resetting only happen when explicitly asked", () => {
  it("Start new replaces the saved assessment with an empty one and saves it", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.load();
    expect(store.startNew().ok).toBe(true);
    expect(store.getSnapshot().record?.profile.programmeName).toBe("");
    expect(storage.saved().profile.programmeName).toBe("");
    expect(storage.saved().revision).toBe(1);
  });

  it("Reset deletes the saved assessment", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.load();
    expect(store.reset()).toBe(true);
    expect(store.getSnapshot().status).toBe("empty");
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
  });

  it("a damaged record is replaced only by an explicit Start new or Reset", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, "{broken");
    store.load();
    expect(storage.data.get(STORAGE_KEY)).toBe("{broken");
    store.startNew();
    expect(store.getSnapshot().status).toBe("ready");
  });
});

describe("two tabs cannot overwrite each other", () => {
  it("stops saving if another tab saved in the meantime", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("PeKa Sihat", 3)));
    store.load();
    // The other tab saves revision 4.
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Other tab", 4)));
    store.update((a) => (a.profile.programmeName = "This tab"));
    vi.advanceTimersByTime(400);
    expect(store.getSnapshot().status).toBe("conflict");
    expect(storage.saved().profile.programmeName).toBe("Other tab");
  });

  it("stops saving if another tab reset the assessment", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.load();
    storage.data.delete(STORAGE_KEY);
    store.update((a) => (a.profile.programmeName = "This tab"));
    store.flush();
    expect(store.getSnapshot().status).toBe("conflict");
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
  });

  it("is told straight away when another tab changes the saved assessment", () => {
    const { store, storage } = setup();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("PeKa Sihat", 3)));
    store.load();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord("Other tab", 4)));
    store.externalChange();
    expect(store.getSnapshot().status).toBe("conflict");
    store.update((a) => (a.profile.programmeName = "This tab"));
    store.flush();
    expect(storage.saved().profile.programmeName).toBe("Other tab");
  });

  it("an empty Home page simply shows work started in another tab", () => {
    const { store, storage } = setup();
    store.load();
    storage.data.set(STORAGE_KEY, JSON.stringify(savedRecord()));
    store.externalChange();
    expect(store.getSnapshot().status).toBe("ready");
  });
});
