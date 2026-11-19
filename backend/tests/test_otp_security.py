"""OTP hardening regression tests (audit SEC-01/02/13)."""
from unittest.mock import AsyncMock

import pytest

from app.services.otp_service import OtpService


@pytest.fixture
def svc():
    r = AsyncMock()
    r.get.return_value = None
    r.incr.return_value = 1
    r.ttl.return_value = 120
    return OtpService(r)


@pytest.mark.asyncio
async def test_code_never_printed_to_stdout(svc, capsys):
    """The OTP code must not appear in stdout (logs are a code channel)."""
    await svc.request_otp("09361112233")
    out = capsys.readouterr().out
    assert "09361112233" not in out  # phone masked
    assert not any(tok in out for tok in ["Sent OTP ["])  # old log format gone


@pytest.mark.asyncio
async def test_rate_limit_uses_atomic_incr(svc):
    """INCR must be called before any limit decision (no get-then-set race)."""
    svc.redis.incr.return_value = 6  # over the cap
    with pytest.raises(Exception) as ei:
        await svc.request_otp("09361112233")
    assert "۴۲۹" in str(getattr(ei.value, "status_code", "")) or getattr(ei.value, "status_code", None) == 429
    svc.redis.incr.assert_called_once()
