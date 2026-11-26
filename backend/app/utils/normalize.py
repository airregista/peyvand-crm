"""Phone normalization to canonical Iranian mobile or landline format.

Digit escapes keep this file encoding-agnostic: \u06f0-\u06f9 are Persian,
\u0660-\u0669 are Arabic-Indic digits.
"""
from __future__ import annotations

import re
import unicodedata

_LATIN = {chr(0x06F0 + i): str(i) for i in range(10)}  # Persian digits
_LATIN.update({chr(0x0660 + i): str(i) for i in range(10)})  # Arabic digits

# Mobile: 09XXXXXXXXX (11 digits)
# Provincial Landline: 0[1-8]XXXXXXXX (11 digits, e.g. 021XXXXXXXX)
# Local Landline without province code: 8 digits (e.g. 88776655)
IRANIAN_PHONE_PATTERN = re.compile(r"^(?:09\d{9}|0[1-8]\d{9}|\d{8})$")


def normalize_phone(raw: str | None) -> str | None:
    """Return canonical phone string or None when the input cannot be a valid phone number.

    Accepts:
    - Mobile: 09XXXXXXXXX (11 digits)
    - Provincial Landline: 0[1-8]XXXXXXXX (11 digits, e.g. 021XXXXXXXX)
    - 8-digit landline without province code (e.g. 88776655)
    Handles Persian/Arabic digits, +98 / 0098 prefixes, and separators.
    """
    if not raw:
        return None
    digits = "".join(_LATIN.get(ch, ch) for ch in unicodedata.normalize("NFKC", str(raw)))
    cleaned = "".join(ch for ch in digits if ch.isdigit())
    if cleaned.startswith("0098"):
        cleaned = "0" + cleaned[4:]
    elif cleaned.startswith("98") and len(cleaned) == 12:
        cleaned = "0" + cleaned[2:]
    if len(cleaned) == 10:
        if cleaned.startswith("9"):
            cleaned = "0" + cleaned
        elif cleaned[0] in "12345678":
            cleaned = "0" + cleaned
    if IRANIAN_PHONE_PATTERN.match(cleaned):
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
    assert normalize_phone("02112345678") == "02112345678"  # landline with province code
    assert normalize_phone("88776655") == "88776655"        # 8-digit landline without province code
    assert normalize_phone("+98 21 8877 6655") == "02188776655"
    assert normalize_phone("021-8877-6655") == "02188776655"
    print("normalize_phone self-check OK")
