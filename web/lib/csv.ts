/**
 * A small CSV reader (RFC 4180 style), written for the indicator import.
 * - Cells are separated by commas; rows by CRLF, LF or CR.
 * - A cell that starts with a double quote may contain commas, line
 *   breaks and doubled quotes ("" means one "). Line breaks inside a
 *   cell are kept as "\n".
 * - Values are returned exactly as written: nothing is trimmed or
 *   converted here, and nothing is ever run.
 */
export type CsvParseResult =
  | { ok: true; rows: string[][] }
  /** A quoted cell was never closed. `row` is the 1-based row where it started. */
  | { ok: false; row: number };

export function parseCsv(text: string): CsvParseResult {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let quoteStartRow = 0;
  let i = 0;

  const endCell = () => {
    row.push(cell);
    cell = "";
  };
  const endRow = () => {
    endCell();
    rows.push(row);
    row = [];
  };

  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      if (ch === "\r") {
        // Line break inside a quoted cell: keep it as a single "\n".
        cell += "\n";
        i += text[i + 1] === "\n" ? 2 : 1;
        continue;
      }
      cell += ch;
      i++;
      continue;
    }
    if (ch === '"' && cell === "") {
      inQuotes = true;
      quoteStartRow = rows.length + 1;
      i++;
      continue;
    }
    if (ch === ",") {
      endCell();
      i++;
      continue;
    }
    if (ch === "\r" || ch === "\n") {
      endRow();
      i += ch === "\r" && text[i + 1] === "\n" ? 2 : 1;
      continue;
    }
    cell += ch;
    i++;
  }

  if (inQuotes) return { ok: false, row: quoteStartRow };
  // The last row, unless the text simply ended with a line break.
  if (cell !== "" || row.length > 0) endRow();
  return { ok: true, rows };
}
