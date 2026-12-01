import { describe, expect, it } from "vitest";
import { buildCsp } from "./csp";

describe("Content Security Policy (production)", () => {
  const csp = buildCsp("abc123", false);

  it("only lets the app contact its own website", () => {
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).not.toMatch(/https?:\/\//); // no outside addresses at all
    expect(csp).not.toContain("*");
  });

  it("requires this visit's nonce for scripts and styles", () => {
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("style-src 'self' 'nonce-abc123'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
  });
});
