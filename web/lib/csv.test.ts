import { describe, expect, it } from "vitest";
import { parseCsv } from "./csv";

const rows = (text: string) => {
  const r = parseCsv(text);
  if (!r.ok) throw new Error(`unexpected failure at row ${r.row}`);
  return r.rows;
};

describe("CSV reader", () => {
  it("reads simple rows with plain (LF) line endings", () => {
    expect(rows("a,b,c\n1,2,3\n")).toEqual([["a", "b", "c"], ["1", "2", "3"]]);
  });

  it("reads Excel's Windows line endings (CRLF)", () => {
    expect(rows("a,b\r\n1,2\r\n")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("reads a quoted cell containing commas", () => {
    expect(rows('x,"one, two",y')).toEqual([["x", "one, two", "y"]]);
  });

  it("reads a quoted cell containing line breaks (LF and CRLF), keeping them as \\n", () => {
    expect(rows('x,"line 1\nline 2"\r\nnext,"a\r\nb"')).toEqual([["x", "line 1\nline 2"], ["next", "a\nb"]]);
  });

  it('reads a doubled quote ("") inside a quoted cell as one quote', () => {
    expect(rows('"Sasaran ""A"": 100%",z')).toEqual([['Sasaran "A": 100%', "z"]]);
  });

  it("keeps trailing empty columns and comma-only lines (the importer drops them)", () => {
    expect(rows("a,b,,,\r\n,,,,\r\n")).toEqual([["a", "b", "", "", ""], ["", "", "", "", ""]]);
  });

  it("keeps spaces, symbols and curly quotes exactly (no trimming here)", () => {
    expect(rows(" peka  sihat ,≥ 80%,“petikan”,<=5%")).toEqual([[" peka  sihat ", "≥ 80%", "“petikan”", "<=5%"]]);
  });

  it("treats a quote in the middle of an unquoted cell as an ordinary character", () => {
    expect(rows('5" kertas,b')).toEqual([['5" kertas', "b"]]);
  });

  it("reads a last row without a final line break", () => {
    expect(rows("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("reports a quoted cell that is never closed, with the row where it started", () => {
    expect(parseCsv('a,b\r\n1,"never closed\r\nmore')).toEqual({ ok: false, row: 2 });
  });
});
