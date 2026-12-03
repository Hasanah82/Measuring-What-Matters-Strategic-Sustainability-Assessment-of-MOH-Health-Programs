import { describe, expect, it } from "vitest";
import { buildCsp } from "./csp";

/** Turns "a x y; b z" into { a: ["x", "y"], b: ["z"] }. */
function parse(csp: string): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const part of csp.split(";")) {
    const [name, ...sources] = part.trim().split(/\s+/);
    if (name) out[name] = sources;
  }
  return out;
}

const NONCE = "abc123";

// The complete live (production) policy, rule by rule. Any change to the
// policy must be made here on purpose, so nothing is loosened by accident.
const EXPECTED_PRODUCTION: Record<string, string[]> = {
  "default-src": ["'self'"],
  "script-src": ["'self'", `'nonce-${NONCE}'`],
  "style-src": ["'self'", `'nonce-${NONCE}'`],
  "connect-src": ["'self'"],
  "img-src": ["'self'", "blob:", "data:"],
  "font-src": ["'self'"],
  "media-src": ["'self'"],
  "worker-src": ["'self'"],
  "manifest-src": ["'self'"],
  "object-src": ["'none'"],
  "frame-src": ["'none'"],
  "frame-ancestors": ["'none'"],
  "base-uri": ["'none'"],
  "form-action": ["'none'"],
  "upgrade-insecure-requests": [],
};

// Sources that would let the app load from, or talk to, other websites.
const ALLOWED_SOURCES = new Set([
  "'self'",
  "'none'",
  `'nonce-${NONCE}'`,
  "blob:",
  "data:",
]);

describe("Content Security Policy: live site (production)", () => {
  const csp = buildCsp(NONCE, false);
  const rules = parse(csp);

  it("matches the approved policy exactly, rule by rule", () => {
    expect(rules).toEqual(EXPECTED_PRODUCTION);
  });

  it("only lets the app contact and load from its own website", () => {
    for (const sources of Object.values(rules)) {
      for (const source of sources) {
        expect(ALLOWED_SOURCES.has(source), `unexpected source ${source}`).toBe(true);
      }
    }
    // No outside addresses, schemes like https: or wildcards anywhere.
    expect(csp).not.toMatch(/https?:/);
    expect(csp).not.toContain("*");
  });

  it("never allows unsafe settings or strict-dynamic", () => {
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("strict-dynamic");
  });

  it("puts the given nonce in the policy, and a new nonce gives a new policy", () => {
    expect(rules["script-src"]).toContain(`'nonce-${NONCE}'`);
    expect(buildCsp("other456", false)).toContain("'nonce-other456'");
    expect(buildCsp("other456", false)).not.toEqual(csp);
  });
});

describe("Content Security Policy: local development only", () => {
  const rules = parse(buildCsp(NONCE, true));

  it("adds the two developer relaxations and nothing else", () => {
    expect(rules).toEqual({
      ...EXPECTED_PRODUCTION,
      "script-src": ["'self'", `'nonce-${NONCE}'`, "'unsafe-eval'"],
      "style-src": ["'self'", "'unsafe-inline'"],
      "upgrade-insecure-requests": undefined,
    } as Record<string, string[] | undefined>);
  });

  it("still only lets the app contact its own website", () => {
    expect(rules["connect-src"]).toEqual(["'self'"]);
    expect(rules["default-src"]).toEqual(["'self'"]);
  });
});
