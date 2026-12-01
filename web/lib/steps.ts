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
