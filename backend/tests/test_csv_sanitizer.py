"""CSV formula-injection sanitizer + import cap (audit SEC-06/07)."""
from app.utils.csv_sanitize import sanitize_csv_cell


def test_formula_chars_prefixed():
    for bad in ("=x", "+x", "-x", "@x"):
        assert sanitize_csv_cell(bad).startswith("'")


def test_normal_text_untouched():
    assert sanitize_csv_cell("علی رضایی") == "علی رضایی"
    assert sanitize_csv_cell("+989123456789").startswith("'")


def test_non_string_passthrough():
    assert sanitize_csv_cell(123.45) == 123.45
    assert sanitize_csv_cell(None) is None
