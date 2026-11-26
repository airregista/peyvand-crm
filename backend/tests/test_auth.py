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
    def __init__(self, cookies: dict = None, headers: dict = None, query_params: dict = None, url_path: str = "/"):
        self.cookies = cookies or {}
        self.headers = Headers(headers or {})
        self.query_params = query_params or {}
        self.url = type("MockUrl", (), {"path": url_path})()


class MockRedis:
    def __init__(self):
        self.storage = {}

    async def exists(self, key):
        return 1 if key in self.storage else 0

    async def set(self, key, value, *args, **kwargs):
        self.storage[key] = value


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
    assert "حساب کاربری شما در انتظار تایید مدیر سیستم است." in exc.value.detail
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


@pytest.mark.asyncio
async def test_logout_revokes_bearer_token_in_redis():
    """T028 / FR-006: Logout extracts Bearer token and revokes jti in Redis."""
    from app.api.auth import logout
    from app.core.security import create_access_token, decode_token
    from app.core.token_denylist import DENYLIST_PREFIX

    user_id = uuid.uuid4()
    access_token = create_access_token({"sub": str(user_id)})
    payload = decode_token(access_token)
    jti = payload["jti"]

    mock_redis = MockRedis()
    request = MockRequest(headers={"Authorization": f"Bearer {access_token}"})
    response = Response()

    res = await logout(request=request, response=response, redis=mock_redis)

    assert res == {"ok": True}
    assert f"{DENYLIST_PREFIX}{jti}" in mock_redis.storage


@pytest.mark.asyncio
async def test_bearer_token_rejected_401_after_logout():
    """T061: after logout, replaying the same Bearer token is rejected 401 by get_current_user."""
    from app.api.auth import logout
    from app.api.deps import get_current_user
    from app.core.security import create_access_token

    active_user = _make_user(is_active=True)
    access_token = create_access_token({"sub": str(active_user.id)})

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return active_user
            return MockRes()

    mock_redis = MockRedis()

    # Before logout: the same token authenticates fine
    user = await get_current_user(token=access_token, db=MockDB(), redis=mock_redis)
    assert user.id == active_user.id

    request = MockRequest(headers={"Authorization": f"Bearer {access_token}"})
    response = Response()
    res = await logout(request=request, response=response, redis=mock_redis)
    assert res == {"ok": True}

    # Replay after logout: jti is denylisted → 401
    with pytest.raises(HTTPException) as exc:
        await get_current_user(token=access_token, db=MockDB(), redis=mock_redis)
    assert exc.value.status_code == 401
    assert "توکن نامعتبر یا منقضی است" in exc.value.detail


@pytest.mark.asyncio
async def test_query_token_restricted_to_sse_streaming():
    """T029 / FR-008: ?token= query parameter is strictly limited to SSE streaming routes."""
    from app.api.deps import get_auth_token

    sample_token = "valid_sample_token_xyz"

    # 1. Allowed on AI chat stream
    req_ai_stream = MockRequest(
        query_params={"token": sample_token},
        url_path="/api/v1/ai/chat/stream",
    )
    token_ai = await get_auth_token(request=req_ai_stream, token=None)
    assert token_ai == sample_token

    # 2. Allowed on campaigns stream
    req_camp_stream = MockRequest(
        query_params={"token": sample_token},
        url_path="/api/v1/campaigns/stream",
    )
    token_camp = await get_auth_token(request=req_camp_stream, token=None)
    assert token_camp == sample_token

    # 3. Rejected on standard REST endpoint (e.g. /customers)
    req_customers = MockRequest(
        query_params={"token": sample_token},
        url_path="/api/v1/customers",
    )
    token_cust = await get_auth_token(request=req_customers, token=None)
    assert token_cust is None

    # 4. Rejected on standard REST endpoint (e.g. /deals)
    req_deals = MockRequest(
        query_params={"token": sample_token},
        url_path="/api/v1/deals",
    )
    token_deals = await get_auth_token(request=req_deals, token=None)
    assert token_deals is None


@pytest.mark.asyncio
async def test_refresh_token_rotation_revokes_old_and_sets_new_cookies():
    """T005 / FR-004: /auth/refresh revokes old refresh jti, rotates both cookies, and rejects replay."""
    from app.core.security import decode_token
    from app.core.token_denylist import DENYLIST_PREFIX

    user = _make_user(is_active=True)
    old_refresh = create_refresh_token({"sub": str(user.id)})
    old_jti = decode_token(old_refresh)["jti"]

    class MockDB:
        async def execute(self, q):
            class MockRes:
                def scalar_one_or_none(self):
                    return user
            return MockRes()

    mock_redis = MockRedis()
    request = MockRequest(cookies={REFRESH_COOKIE: old_refresh})
    response = Response()

    res = await refresh_access_token(
        request=request,
        response=response,
        db=MockDB(),
        redis=mock_redis,
    )
    assert res.ok is True
    assert f"{DENYLIST_PREFIX}{old_jti}" in mock_redis.storage
    cookies = response.headers.getlist("set-cookie")
    assert any("peyvand_access=" in c for c in cookies)
    assert any("peyvand_refresh=" in c and "Path=/api/v1/auth" in c for c in cookies)

    # Replaying rotated old refresh cookie must fail 401
    with pytest.raises(HTTPException) as exc:
        await refresh_access_token(
            request=MockRequest(cookies={REFRESH_COOKIE: old_refresh}),
            response=Response(),
            db=MockDB(),
            redis=mock_redis,
        )
    assert exc.value.status_code == 401

