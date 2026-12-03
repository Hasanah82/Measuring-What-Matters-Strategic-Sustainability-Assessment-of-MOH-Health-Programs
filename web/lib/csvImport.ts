import { IndicatorSchema, LONG_TEXT_MAX, SHORT_TEXT_MAX, type Indicator } from "./assessment";
import { parseCsv } from "./csv";
import type { DomainNumber } from "./steps";
import { newIndicator } from "./existingData";

/**
 * Reads an indicator list from a CSV file in the GMEC column layout
 * (TICKETS.md, Ticket 4). Runs in the browser only; nothing is uploaded.
 *
 * - Only rows whose level (PERINGKAT) is PeKa Sihat or PeKa B40 are kept.
 * - Values are kept exactly as written (only the ends of each cell are
 *   trimmed). Nothing is calculated, judged or shortened.
 * - The sustainability domain is only *suggested* from the GMEC
 *   dimension; the assessment team decides.
 * - Any problem rejects the whole file with a plain message, so the
 *   caller changes nothing.
 */

export const CSV_MAX_BYTES = 1024 * 1024; // 1 MB
export const CSV_MAX_ROWS = 500; // non-empty rows, not counting the heading row

export const GMEC_HEADINGS = [
  "DIMENSI",
  "PERINGKAT",
  "CODE",
  "INDIKATOR/PELAPORAN",
  "FREKUENSI PELAPORAN",
  "JENIS PEMANTAUAN",
  "SASARAN",
] as const;

/** Which indicator field each column goes into, and that field's length limit. */
const COLUMNS: { heading: (typeof GMEC_HEADINGS)[number]; field: keyof Indicator; max: number }[] = [
  { heading: "DIMENSI", field: "gmecDimension", max: SHORT_TEXT_MAX },
  { heading: "PERINGKAT", field: "level", max: SHORT_TEXT_MAX },
  { heading: "CODE", field: "code", max: SHORT_TEXT_MAX },
  { heading: "INDIKATOR/PELAPORAN", field: "indicator", max: LONG_TEXT_MAX },
  { heading: "FREKUENSI PELAPORAN", field: "frequency", max: SHORT_TEXT_MAX },
  { heading: "JENIS PEMANTAUAN", field: "type", max: SHORT_TEXT_MAX },
  { heading: "SASARAN", field: "target", max: SHORT_TEXT_MAX },
];

/** For matching only: ends trimmed, inner spaces collapsed, lower case, leading "2." / "2. " removed. */
export function normaliseLabel(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/^\d+\s*\.\s*/, "");
}

const PEKA_SIHAT_LEVELS = new Set(["peka sihat", "peka b40"]);

export function isPekaSihatLevel(level: string): boolean {
  return PEKA_SIHAT_LEVELS.has(normaliseLabel(level));
}

/** Agreed suggestions (a starting point only). Pelanggan and Inovasi & Pembelajaran: none. */
const DOMAIN_SUGGESTIONS = new Map<string, DomainNumber>([
  ["kewangan", 2], // Financial Sustainability
  ["operasi dalaman", 3], // Service Delivery and Capacity
  ["tatakelola", 4], // Institutional and Stakeholder Support
  ["kapasiti organisasi", 3], // Service Delivery and Capacity
]);

export function suggestDomain(dimension: string): DomainNumber | null {
  return DOMAIN_SUGGESTIONS.get(normaliseLabel(dimension)) ?? null;
}

export type CsvImportResult =
  | { ok: true; indicators: Indicator[]; kept: number; leftOut: number }
  | { ok: false; message: string };

const SAVE_AS_UTF8 = 'Please open it in Excel and save it again as "CSV UTF-8 (Comma delimited)".';

function fail(message: string): CsvImportResult {
  return { ok: false, message };
}

function quote(value: string): string {
  const v = value.replace(/\s+/g, " ");
  return `"${v.length > 40 ? `${v.slice(0, 40)}…` : v}"`;
}

/** Turns the file's bytes into checked indicators, or a plain message saying why not. */
export function readIndicatorCsv(bytes: Uint8Array, makeId: () => string): CsvImportResult {
  if (bytes.length > CSV_MAX_BYTES) {
    return fail(`This file is too large (${Math.ceil(bytes.length / 1024)} KB). The limit is 1 MB.`);
  }
  if (bytes.length === 0) return fail("This file is empty.");

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return fail(`This file could not be read as CSV UTF-8 text. ${SAVE_AS_UTF8}`);
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // Excel's BOM mark
  if (text.includes("�") || text.includes("\u0000")) {
    return fail(`This file contains garbled characters. ${SAVE_AS_UTF8}`);
  }

  const parsed = parseCsv(text);
  if (!parsed.ok) {
    return fail(`Row ${parsed.row}: a quoted cell is never closed, so the file could not be read. ${SAVE_AS_UTF8}`);
  }

  // Trim the ends of every cell; drop empty cells on the right.
  const rows = parsed.rows.map((cells) => {
    const trimmed = cells.map((c) => c.trim());
    while (trimmed.length > 0 && trimmed[trimmed.length - 1] === "") trimmed.pop();
    return trimmed;
  });

  const heading = rows[0] ?? [];
  const expected = GMEC_HEADINGS.map((h) => h.toLowerCase());
  const found = heading.map((h) => h.replace(/\s+/g, " ").toLowerCase());
  if (found.length !== expected.length || found.some((h, i) => h !== expected[i])) {
    return fail(
      `The first line must be the seven GMEC headings, in this order: ${GMEC_HEADINGS.join(", ")}. ` +
        `Found: ${heading.length ? heading.join(", ") : "(an empty line)"}.`,
    );
  }

  // Data rows with any content, with their spreadsheet row numbers.
  const data = rows
    .map((cells, i) => ({ cells, rowNumber: i + 1 }))
    .slice(1)
    .filter((r) => r.cells.length > 0);
  if (data.length > CSV_MAX_ROWS) {
    return fail(`This file has ${data.length} rows with content. The limit is ${CSV_MAX_ROWS}.`);
  }

  const indicators: Indicator[] = [];
  let leftOut = 0;
  for (const { cells, rowNumber } of data) {
    const value = (i: number) => cells[i] ?? "";
    if (!isPekaSihatLevel(value(1))) {
      leftOut++; // Syarikat, SPM, HSOP, SPIKPA, blank or anything else: not checked further.
      continue;
    }
    if (cells.length > COLUMNS.length) {
      return fail(`Row ${rowNumber}: there is a value after the seventh column (SASARAN). Please check the file.`);
    }
    for (const [i, col] of COLUMNS.entries()) {
      if (value(i).length > col.max) {
        return fail(
          `Row ${rowNumber}: ${col.heading} is too long (${value(i).length} characters; the limit is ${col.max}). ` +
            "Nothing has been shortened. Please shorten it in the file and import again.",
        );
      }
    }
    if (value(3) === "") return fail(`Row ${rowNumber}: the indicator name (INDIKATOR/PELAPORAN) is empty.`);
    const typeKey = normaliseLabel(value(5));
    if (typeKey !== "indikator" && typeKey !== "pelaporan") {
      return fail(
        `Row ${rowNumber}: JENIS PEMANTAUAN must be "Indikator" or "Pelaporan" (found: ${value(5) ? quote(value(5)) : "nothing"}).`,
      );
    }

    const suggested = suggestDomain(value(0));
    const indicator: Indicator = {
      ...newIndicator(makeId()),
      gmecDimension: value(0),
      level: value(1),
      code: value(2),
      indicator: value(3),
      frequency: value(4),
      type: typeKey === "indikator" ? "Indikator" : "Pelaporan",
      target: value(6),
      domain: suggested,
      domainSuggested: suggested !== null,
    };
    if (!IndicatorSchema.safeParse(indicator).success) {
      return fail(`Row ${rowNumber} could not be checked. Please check the file.`);
    }
    indicators.push(indicator);
  }

  if (indicators.length === 0) {
    return fail(
      `No PeKa Sihat rows were found. Only rows whose PERINGKAT is "PeKa Sihat" or "PeKa B40" are imported ` +
        `(${leftOut} ${leftOut === 1 ? "row" : "rows"} for other levels were left out).`,
    );
  }
  return { ok: true, indicators, kept: indicators.length, leftOut };
}
