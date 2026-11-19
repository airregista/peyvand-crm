"""normalize_phone pytest coverage — promotes the __main__ self-checks
(backend/app/utils/normalize.py:32-42) into the suite (plan 010 Step 8.5)."""
import pytest

from app.utils.normalize import normalize_phone


def test_persian_digits():
    P = chr(0x06F0) + chr(0x06F9) + chr(0x06F1) + chr(0x06F2) + chr(0x06F3) + chr(0x06F4) + chr(0x06F5) + chr(0x06F6) + chr(0x06F7) + chr(0x06F8) + chr(0x06F9)
    assert normalize_phone(P) == "09123456789"


def test_plus98_prefix():
    assert normalize_phone("+98 912 345 6789") == "09123456789"


def test_double_zero_prefix():
    assert normalize_phone("00989123456789") == "09123456789"


def test_leading_nine_without_zero():
    assert normalize_phone("9123456789") == "09123456789"


def test_separators():
    assert normalize_phone("0912-345-6789") == "09123456789"


def test_garbage_rejected():
    assert normalize_phone("12345") is None


def test_landline_rejected():
    assert normalize_phone("02112345678") is None


def test_empty_rejected():
    assert normalize_phone("") is None
    assert normalize_phone(None) is None


# --- plan 019: schema entry paths adopt the canonical normalizer (TECH-03) ---

def test_customer_create_accepts_persian_digits_and_canonicalizes():
    from app.schemas.customer import CustomerCreate

    c = CustomerCreate(name="x", phone="۰۹۱۲۳۴۵۶۷۸۹")
    assert c.phone == "09123456789"


def test_customer_create_rejects_landline():
    from pydantic import ValidationError

    from app.schemas.customer import CustomerCreate

    with pytest.raises(ValidationError):
        CustomerCreate(name="x", phone="02112345678")
