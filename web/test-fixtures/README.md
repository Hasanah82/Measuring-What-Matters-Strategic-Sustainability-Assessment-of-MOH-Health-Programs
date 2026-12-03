# Test files (made-up only)

`gmec-sample-made-up.csv` is an **invented** file in the GMEC CSV column layout, used by the automated tests and the browser checks. It is not based on any real GMEC figures. It copies the *features* of the real export (Excel "CSV UTF-8" with BOM, Windows line endings, trailing empty columns, comma-only lines at the end, a quoted multi-line target with a comma and doubled quotes, ≥ / ≤ and curly quotes, repeated codes, rows for other levels).

The real GMEC file is internal: never add it here. Git blocks `.csv` files everywhere except this folder.
