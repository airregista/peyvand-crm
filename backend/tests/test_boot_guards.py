"""Production boot guards (audit SEC-03/04)."""
import importlib

import pytest

from app.core.config import settings


def test_dev_boots_clean():
    # default (development) settings must not raise
    import app.main  # noqa: F401


def test_otp_bypass_disabled_by_default():
    assert settings.DEV_OTP_BYPASS is False


def test_otp_bypass_flag_gates_fixed_code(monkeypatch):
    from app.services.otp_service import OtpService
    from unittest.mock import AsyncMock

    r = AsyncMock()
    r.incr.return_value = 1
    svc = OtpService(r)

    monkeypatch.setattr(settings, "DEV_OTP_BYPASS", True)
    import asyncio
    code_on = asyncio.new_event_loop().run_until_complete(svc.request_otp("09121234567"))
    monkeypatch.setattr(settings, "DEV_OTP_BYPASS", False)
    code_off = asyncio.new_event_loop().run_until_complete(svc.request_otp("09121234567"))
    # With flag on → deterministic; with flag off → random 5-digit (astronomically unlikely equal)
    assert code_on == "12345"
    assert code_off != "12345"
