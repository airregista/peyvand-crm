"""Unit tests for Inactive User rejection at login (OTP verify) and refresh token (User Story 3, T044)."""
import uuid
import pytest
from fastapi import HTTPException, Response
from starlette.datastructures import Headers

from app.api.auth import REFRESH_COOKIE, refresh_access_token, verify_otp
from app.core.security import create_refresh_token
from app.models.user import User, UserRole
from app.schemas.auth import OtpVerifyRequest


def _make_user(is_active: bool = True) -> User:
    return User(
        id=uuid.uuid4(),
        phone="09121234567",
        full_name="کاربر تست",
        email="test@peyvand.ir",
        role=UserRole.SALES_AGENT,
        is_active=is_active,
    )


class MockRequest:
    def __init__(self, cookies: dict):
        self.cookies = cookies
        self.headers = Headers()


class MockRedis:
    async def exists(self, key):
        return 0

    async def set(self, *args, **kwargs):
        pass


class MockOtpService:
    def __init__(self, is_valid: bool = True):
        self._valid = is_valid

    async def verify_otp(self, phone: str, code: str) -> bool:
        return self._valid


@pytest.mark.asyncio
async def test_inactive_user_verify_otp_rejected_403():
    """T044: Inactive user attempting OTP verification must be rejected with 403 Forbidden."""
    inactive_user = _make_user(is_active=False)

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return inactive_user
            return MockRes()

    req = OtpVerifyRequest(phone="09121234567", code="12345")
    response = Response()

    with pytest.raises(HTTPException) as exc:
        await verify_otp(
            payload=req,
            response=response,
            db=MockDB(),
            otp_service=MockOtpService(is_valid=True),
        )

    assert exc.value.status_code == 403
    assert "حساب کاربری شما غیرفعال یا در انتظار تایید مدیر سیستم است" in exc.value.detail
    # Ensure no cookies were set
    assert "set-cookie" not in response.headers


@pytest.mark.asyncio
async def test_inactive_user_refresh_token_rejected_403():
    """T044: Inactive user attempting token refresh must be rejected with 403 Forbidden."""
    inactive_user = _make_user(is_active=False)
    refresh_token = create_refresh_token({"sub": str(inactive_user.id)})

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return inactive_user
            return MockRes()

    request = MockRequest(cookies={REFRESH_COOKIE: refresh_token})
    response = Response()

    with pytest.raises(HTTPException) as exc:
        await refresh_access_token(
            request=request,
            response=response,
            db=MockDB(),
            redis=MockRedis(),
        )

    assert exc.value.status_code == 403
    assert "حساب کاربری شما غیرفعال یا در انتظار تایید مدیر سیستم است" in exc.value.detail


@pytest.mark.asyncio
async def test_active_user_verify_otp_success_200():
    """T044: Active user attempting OTP verification succeeds and receives cookies."""
    active_user = _make_user(is_active=True)

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return active_user
            return MockRes()

    req = OtpVerifyRequest(phone="09121234567", code="12345")
    response = Response()

    result = await verify_otp(
        payload=req,
        response=response,
        db=MockDB(),
        otp_service=MockOtpService(is_valid=True),
    )

    assert result.user.id == active_user.id
    assert result.user.is_active is True
    assert "set-cookie" in response.headers
