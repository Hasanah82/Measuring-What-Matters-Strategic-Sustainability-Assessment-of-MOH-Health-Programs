/** The four steps of an assessment, in order (BRIEF.md section 6). */
export const STEPS = [
  { label: "Profile", href: "/profile" },
  { label: "Assessment", href: "/assessment/1" },
  { label: "Summary", href: "/summary" },
  { label: "Decision", href: "/decision" },
] as const;

/** The five domain pages are numbered 1 to 5. */
export const DOMAIN_NUMBERS = [1, 2, 3, 4, 5] as const;

export const ILLUSTRATIVE_LABEL = "Illustrative, not official MOH data";

export type DomainNumber = (typeof DOMAIN_NUMBERS)[number];

/**
 * Turns the text in the address (/assessment/<text>) into a domain number.
 * Only exactly "1", "2", "3", "4" or "5" is accepted. Anything else,
 * such as "01", "1.0", "1e0" or "0x1", gives null (Page not found).
 */
export function parseDomainParam(text: string): DomainNumber | null {
  return DOMAIN_NUMBERS.find((d) => String(d) === text) ?? null;
}
