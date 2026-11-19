"""Phone normalization to canonical Iranian mobile format (Spec Assumptions).

Digit escapes keep this file encoding-agnostic: \u06f0-\u06f9 are Persian,
\u0660-\u0669 are Arabic-Indic digits.
"""
import unicodedata

_LATIN = {chr(0x06F0 + i): str(i) for i in range(10)}  # Persian digits
_LATIN.update({chr(0x0660 + i): str(i) for i in range(10)})  # Arabic digits


def normalize_phone(raw: str) -> str | None:
    """Return canonical `09xxxxxxxxx` or None when the input cannot be a valid mobile number.

    Handles Persian/Arabic digits, +98 / 0098 prefixes, and separators.
    """
    if not raw:
        return None
    digits = "".join(_LATIN.get(ch, ch) for ch in unicodedata.normalize("NFKC", raw))
    cleaned = "".join(ch for ch in digits if ch.isdigit())
    if cleaned.startswith("0098"):
        cleaned = "0" + cleaned[4:]
    elif cleaned.startswith("98") and len(cleaned) == 12:
        cleaned = "0" + cleaned[2:]
    if len(cleaned) == 10 and cleaned.startswith("9"):
        cleaned = "0" + cleaned
    if len(cleaned) == 11 and cleaned.startswith("09") and cleaned[1] == "9":
        return cleaned
    return None


if __name__ == "__main__":
    # self-check
    P = chr(0x06F0) + chr(0x06F9) + chr(0x06F1) + chr(0x06F2) + chr(0x06F3) + chr(0x06F4) + chr(0x06F5) + chr(0x06F6) + chr(0x06F7) + chr(0x06F8) + chr(0x06F9)
    assert normalize_phone(P) == "09123456789"
    assert normalize_phone("+98 912 345 6789") == "09123456789"
    assert normalize_phone("00989123456789") == "09123456789"
    assert normalize_phone("9123456789") == "09123456789"
    assert normalize_phone("0912-345-6789") == "09123456789"
    assert normalize_phone("12345") is None
    assert normalize_phone("02112345678") is None  # landline, not a mobile
    print("normalize_phone self-check OK")
