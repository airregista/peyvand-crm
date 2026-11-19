"""CSV cell sanitizer: prevent formula injection when exports open in Excel/LibreOffice.

Prefixes a tab to text cells beginning with formula metacharacters (=, +, -, @),
so they render as text. Numbers/dates pass through untouched.
"""
FORMULA_CHARS = ("=", "+", "-", "@", "\t", "\r")


def sanitize_csv_cell(value: object) -> object:
    if not isinstance(value, str):
        return value
    if value.startswith(FORMULA_CHARS):
        return "'" + value
    return value


if __name__ == "__main__":
    assert sanitize_csv_cell("=cmd|' /C calc'!A0") == "'=cmd|' /C calc'!A0"
    assert sanitize_csv_cell("+1-234") == "'+1-234"
    assert sanitize_csv_cell("علی") == "علی"
    assert sanitize_csv_cell(123) == 123
    print("csv_sanitize self-check OK")
