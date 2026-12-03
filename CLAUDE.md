# House rules for Measuring What Matters

Read BRIEF.md, ARCHITECTURE.md and SYSTEM_DESIGN.md before any task. If they disagree, BRIEF.md wins.

1. Discuss the approach and wait for Dr Hasanah's OK before writing code. Before anything that deletes, overwrites or goes live, say what will change, what could be lost, how to undo it, and how it will be tried on a copy first.
2. Anything listed as Out of Scope in BRIEF.md stays out. A new feature goes into BRIEF.md first, with Dr Hasanah's approval.
3. Never calculate or show a sustainability score, rating or ranking, or any total, average or percentage of assessment responses or "Target met?" results, anywhere, including the report. These are shown as counts only, labelled as counts. Missing evidence is shown as a finding, never as poor performance. This rule does not forbid programme performance and financial calculations (for example a completion rate or budget utilisation) in a later version, but only using formulas Dr Hasanah has approved and recorded in BRIEF.md and ARCHITECTURE.md, always shown as calculated values next to the reported figures, and never used to set an assessment response, a summary grouping, "Target met?" or a recommendation. In V1 nothing is calculated from entered figures.
4. Assessment data never leaves the user's computer. In V1, no server route or server action may receive assessment data, and there is no database, analytics, outside font or outside script. Keep the Content Security Policy. Any new server file follows SYSTEM_DESIGN.md section 5 and is pointed out to Dr Hasanah.
5. Use illustrative data only, labelled "Illustrative, not official MOH data". Never put patient data, GMEC working figures or internal documents in the app or the repository. Never invent official GMEC indicators, formulas or targets.
6. Work on a branch, in small commits whose message says why. Never push to main: merging happens only after Dr Hasanah has approved the Vercel preview.
7. Every change to the summary rules or the draft-file checks comes with an automated test, and `npm test` passes before committing.
8. Explain each change to Dr Hasanah in simple, plain English before committing.
