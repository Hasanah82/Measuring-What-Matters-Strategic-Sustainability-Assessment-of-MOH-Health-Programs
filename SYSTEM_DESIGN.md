# System Design: Measuring What Matters (Version 1)

How the Version 1 app is put together: its parts, how they connect, where each part runs, and the rules that keep it safe. It follows Step 2 of the course book and should be read with [BRIEF.md](./BRIEF.md) (what and why) and [ARCHITECTURE.md](./ARCHITECTURE.md) (pages, data and rules). If they disagree, **the brief wins**.

> **Status:** agreed design for the **real V1 app** (Next.js with server code). The live link currently shows the **clickable prototype** in `/prototype`, which saves nothing.

---

## 1. The system on one page

```mermaid
flowchart LR
    GH[GitHub<br/>holds the code] -->|push, then deploy| V
    subgraph V [Vercel]
      CDN[CDN<br/>app files, worldwide]
      S[Next.js server<br/>region: Singapore sin1<br/>builds pages only in V1]
    end
    CDN -->|app files| B
    S -->|pages| B
    subgraph PC [Officer's computer: assessment data stays here]
      B[Browser: the app<br/>pages, summary rules, report]
      B <-->|auto-save| LS[(Local storage)]
      B <-->|download / open| DF[Draft file .json]
      CSV[Indicator file .csv] -->|open| B
      B -->|print| PDF[PDF report]
    end
```

**The key point:** in V1, **no arrow carries assessment data to the server or the internet**. The server exists so the app can grow into Version 2, but in V1 it only builds and sends pages.

## 2. The parts

| Part | In V1 | Where it runs |
|---|---|---|
| **Client** | The officer's web browser (laptop or tablet) | Officer's computer |
| **Front end** | Next.js pages | Built and served by Vercel; runs in the browser |
| **Server** | Next.js on Vercel (server functions). **In V1 it only builds pages; it receives no assessment data** | Vercel, Singapore (`sin1`) |
| **Database** | **None.** The browser's local storage holds the one saved assessment | Officer's computer |
| **File storage** | **None.** Draft files and PDFs are saved by the officer like any document | Officer's computer |
| **Third parties** | **None while the app runs.** Fonts are bundled into the app at build time | — |
| **Codebase** | This GitHub repository; the app lives in the `web/` folder | GitHub |
| **Hosting** | Vercel (Hobby plan) | Vercel |

## 3. The arrows: what travels on each

| # | From → To | What travels | Assessment data? |
|---|---|---|---|
| 1 | GitHub → Vercel | The code, on each push | No |
| 2 | Vercel → Browser | App files and pages, the same for everyone | No |
| 3 | Browser ↔ Local storage | The `Assessment` record, auto-saved after each change | Yes, **stays on the device** |
| 4 | Browser → Draft file | The `Assessment` record as a `.json` file, only when the officer clicks Download | Yes, **leaves only if the officer sends it** |
| 5 | Draft file → Browser | An `Assessment` record from a file, **treated as untrusted** until checked | Yes |
| 6 | Browser → PDF | The report, via the browser's print function | Yes, **as a document the officer controls** |
| 7 | Indicator file → Browser | An indicator list from a CSV file in the GMEC column layout, **treated as untrusted** until checked | Yes, **read on the computer only, never uploaded** |

There is **no arrow from the browser to the server carrying assessment data** in V1. Adding one is a Version 2 decision (section 11).

## 4. Browser or server

| Job | Browser | Server |
|---|---|---|
| Show pages and forms | Yes | Builds the pages |
| Save and resume the assessment | Yes (local storage) | No |
| Summary rules (strengths, concerns, gaps; no scores) | Yes | No |
| Check a draft file before opening it | Yes | No |
| Check and read an indicator CSV file | Yes | No |
| Produce the report and PDF | Yes (browser print) | No |
| Receive, store or process assessment data | — | **No (not in V1)** |

The book's rule is *"nothing in the browser is a security control"*. That matters as soon as the server holds data. In V1 the server holds none, so there's nothing on it to protect. Any server route added later must follow section 5's server rules first.

## 5. Rules and where they are enforced

| Rule | How it is enforced | Type |
|---|---|---|
| No sustainability score, rating or ranking, and no total, average or percentage of responses or "Target met?" results, anywhere | Summary logic produces groupings and counts only; automated tests check this. Programme performance calculations come only in a later version, with approved formulas (ARCHITECTURE.md section 8) | Code + test |
| Missing evidence is shown as a finding, not poor performance | Summary logic and screen wording | Code |
| A draft file must be a valid assessment before it opens | Shape check with **Zod**, a version check, and a size limit (1 MB). The file is read as data only, never run | Code + test |
| An indicator CSV file must be valid before it is used | Size and row limits, the GMEC heading row, and a shape check with **Zod** on every row. Read as data only, never run, never uploaded | Code + test |
| V1 covers PeKa Sihat only | On import, only PeKa Sihat rows (also written "PeKa B40") are kept; company-level ("Syarikat") rows and other programmes are never imported | Code + test |
| Indicator results are never turned into a score | "Target met?" shown per indicator and as per-domain counts only; tests check there is no total or percentage | Code + test |
| Internal GMEC files never enter the repository | `.gitignore` blocks CSV and Excel files (made-up test files excepted); demo data and tests use made-up indicators only | Setting + review |
| Ask before replacing current work | A confirmation step when opening a draft, importing indicators or loading the demo | Code |
| Assessment data never leaves the computer | A **Content Security Policy** header that lets the app contact **only its own website** (no outside addresses, analytics, outside fonts or outside scripts). **No V1 code sends assessment data to the server**, which is checked in code review | **Enforced setting** + review |
| Server code receives no assessment data in V1 | V1 has **no API routes or server actions that accept assessment data**; code review checks every new server file | Review |
| Any future server route is safe | Before it is added: an explicit access rule, input checked with Zod, generic error messages to users, and no secrets sent to the browser (book 4.4) | Checklist |
| Typed text can't become code | React displays all text as plain text; raw HTML is never inserted | Framework default |
| No patient-level or confidential data | A notice on the Home page; the officer's responsibility | Guidance only |

**Honest limits** (to state to users and the panel):
- Anyone using the **same browser profile** on that computer can open the saved assessment.
- **Clearing browser data** deletes the saved assessment. The draft file is the backup.
- Once a draft file or PDF is **emailed**, MOH's usual document-handling rules apply. The app can't control it.
- The website link is **public**, but the website contains **only the app and illustrative demo data**. Each officer's assessment stays in their own browser.

## 6. Tech stack (trimmed to the brief)

| Tool | Needed in V1? | Why |
|---|---|---|
| Next.js (standard, with server) | **Yes** | Named in the brief; the server part is ready for Version 2 |
| TypeScript | **Yes** | Named in the brief; catches mistakes early |
| Tailwind CSS | **Yes** | Named in the brief |
| Zod | **Yes** | Checks draft files now; checks server input in Version 2 |
| Vitest | **Yes** | Tests the summary rules and draft-file checks |
| GitHub, Vercel | **Yes** | Code history and hosting |
| Database (e.g. PostgreSQL), sign-in | No | Out of scope: no login and no central database (brief §3) |
| Object storage | No | Files stay with the officer |
| Payments, AI provider | No | Out of scope (brief §3) |
| Error monitoring (e.g. Sentry) | No | It could send data out; revisit in Version 2 |

The course book uses TanStack Start. The brief names Next.js, which the book lists as "also fine".

## 7. Three copies of the app

| Environment | Where | Used for |
|---|---|---|
| **Development** | The build workspace (`npm run dev`) | Building and testing, with illustrative data only |
| **Preview** | A Vercel preview link for each branch (needs a Vercel login) | Checking each change before it goes live |
| **Production** | measuringwhatmattersv1.vercel.app | The version the team uses |

**No secrets exist in V1**: there are no keys or passwords. If Version 2 adds any, each environment gets its own, and they are never put in code, the browser or a chat.

## 8. How changes reach production

1. Each piece of work is done on its **own branch** and saved in small commits with clear messages.
2. A push to GitHub creates a Vercel **preview**.
3. A **different AI model** reviews the change, and every finding is fixed or answered.
4. The preview is checked (the smoke test: every screen, the print button, phone size).
5. **Dr Hasanah approves**, and only then is the branch merged into `main`.
6. Vercel publishes `main` to production.
7. If something goes wrong, Vercel's **Instant Rollback** restores the previous version.

## 9. Region

The server code runs in **Singapore (`sin1`)**, Vercel's closest region to Malaysia. This is set in `vercel.json` and confirmed on the deployment page. App files are served from Vercel's CDN location nearest each user.

Before any **data is stored on a server** (Version 2), **MOH and government data-hosting policy must be checked**, because it may decide where data is allowed to live and which providers are allowed.

## 10. Why the app has server code

Some GMEC information (indicator data, evaluation findings, financial and governance information) is **confidential**. Confidential data can only be held **on a server, behind sign-in**: anything bundled into the app's files can be read by anyone with the public link. The server code is in place so the app can grow into this safely.

**Rule:** confidential data enters the app **only** when all of the following are in place:
1. Sign-in and roles.
2. A protected database.
3. The book's security checklist (4.4) passed.
4. **MOH authorisation** to host that data with the chosen provider and region.

Until then, the app holds illustrative data only.

## 11. What Version 2 would change (not designed yet)

Letting programme owners use the app themselves, and sharing work across the team, needs **sign-in and roles, a shared database, and server routes that receive assessment data**. That brings in the book's Step 3 (database design), the security checklist (4.4) and the data-hosting check above. It needs its own design and approval.

The data model may also change once existing GMEC indicators are mapped to the five domains (as evidence references rather than re-entered data).

## 12. Decisions made

| Decision | Choice |
|---|---|
| Tool for V1 | **Web app as a GMEC team pilot.** An Excel toolkit (no macros) was considered for lower cost and maintenance; revisit after the pilot |
| Kind of app | **Next.js with server code**; in V1 the server only builds pages |
| Where the code lives | A new **`web/` folder** in this repository; the prototype stays in `/prototype` |
| How the team gets the real app | **Same link**: Vercel's Root Directory switches from `prototype` to `web` when V1 is approved |
| Draft file protection | **No password**; handled like other work documents |
| Who can open the website | **Public link**; it holds no assessment data |
| Server region | **Singapore (`sin1`)** |
| Confidential data | **Not in V1.** V1 uses illustrative data only; protected data comes in Version 2, after sign-in, a database and MOH authorisation (section 10) |
