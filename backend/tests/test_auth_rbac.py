import uuid
from datetime import timedelta
import pytest
from fastapi import HTTPException
from app.core.security import create_access_token, decode_token
from app.models.user import User, UserRole
from app.api.deps import check_record_access, require_role
from app.services.otp_service import OtpService


class MockRedis:
    def __init__(self):
        self.store = {}
        self.ttls = {}

    async def get(self, key: str):
        return self.store.get(key)

    async def set(self, key: str, value, ex: int | None = None):
        self.store[key] = str(value)
        if ex is not None:
            self.ttls[key] = ex

    async def incr(self, key: str):
        val = int(self.store.get(key, 0)) + 1
        self.store[key] = str(val)
        return val

    async def expire(self, key: str, seconds: int):
        self.ttls[key] = seconds

    async def ttl(self, key: str):
        return self.ttls.get(key, 120)

    async def delete(self, key: str):
        self.store.pop(key, None)
        self.ttls.pop(key, None)


@pytest.mark.asyncio
async def test_otp_generation_and_verification():
    mock_redis = MockRedis()
    service = OtpService(mock_redis)
    phone = "09123456789"

    code = await service.request_otp(phone)
    assert len(code) == 5
    assert f"otp:{phone}" in mock_redis.store
    assert mock_redis.ttls.get(f"otp:{phone}") == 120

    # Wrong code increases attempts
    with pytest.raises(HTTPException) as exc:
        await service.verify_otp(phone, "00000")
    assert exc.value.status_code == 400

    # Valid code verifies and cleans up
    verified = await service.verify_otp(phone, code)
    assert verified is True
    assert f"otp:{phone}" not in mock_redis.store


@pytest.mark.asyncio
async def test_otp_rate_limiting_throttle():
    mock_redis = MockRedis()
    service = OtpService(mock_redis)
    phone = "09121112233"

    # 5 requests should succeed
    for _ in range(5):
        await service.request_otp(phone)

    # 6th request should fail with 429
    with pytest.raises(HTTPException) as exc:
        await service.request_otp(phone)
    assert exc.value.status_code == 429
    assert "۵ بار در ۱۰ دقیقه" in exc.value.detail


@pytest.mark.asyncio
async def test_otp_max_failed_attempts():
    mock_redis = MockRedis()
    service = OtpService(mock_redis)
    phone = "09129998877"

    await service.request_otp(phone)

    # 3 wrong attempts
    for _ in range(3):
        try:
            await service.verify_otp(phone, "99999")
        except HTTPException:
            pass

    # 4th attempt should reject with max attempts exceeded
    with pytest.raises(HTTPException) as exc:
        await service.verify_otp(phone, "99999")
    assert exc.value.status_code == 400
    assert "بیش از ۳ بار" in exc.value.detail


def test_jwt_token_generation_and_expiration():
    payload = {"sub": str(uuid.uuid4()), "role": "sales_agent"}
    token = create_access_token(payload)
    decoded = decode_token(token)
    assert decoded["sub"] == payload["sub"]
    assert decoded["role"] == "sales_agent"

    # Expired token raises 401
    expired_token = create_access_token(payload, expires_delta=timedelta(seconds=-1))
    with pytest.raises(HTTPException) as exc:
        decode_token(expired_token)
    assert exc.value.status_code == 401


def test_rbac_record_ownership_isolation():
    agent1_id = uuid.uuid4()
    agent2_id = uuid.uuid4()

    agent1 = User(
        id=agent1_id,
        phone="09120000001",
        full_name="Agent 1",
        role=UserRole.SALES_AGENT,
        is_active=True,
    )
    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="Manager",
        role=UserRole.SALES_MANAGER,
        is_active=True,
    )

    # Agent 1 accessing their own record -> OK
    assert check_record_access(agent1, agent1_id) is True

    # Agent 1 accessing Agent 2's record -> 403 Forbidden
    with pytest.raises(HTTPException) as exc:
        check_record_access(agent1, agent2_id)
    assert exc.value.status_code == 403
    assert "فقط به داده‌های اختصاص داده شده به خود دسترسی دارند" in exc.value.detail

    # Sales Manager accessing Agent 2's record -> OK
    assert check_record_access(manager, agent2_id) is True


@pytest.mark.asyncio
async def test_require_role_guard():
    manager_checker = require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])
    admin_checker = require_role([UserRole.ADMIN])

    agent = User(
        id=uuid.uuid4(),
        phone="09120000001",
        full_name="Agent",
        role=UserRole.SALES_AGENT,
        is_active=True,
    )
    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="Manager",
        role=UserRole.SALES_MANAGER,
        is_active=True,
    )
    admin = User(
        id=uuid.uuid4(),
        phone="09120000003",
        full_name="Admin",
        role=UserRole.ADMIN,
        is_active=True,
    )

    # Agent calling manager endpoint -> 403 Forbidden
    with pytest.raises(HTTPException) as exc:
        await manager_checker(agent)
    assert exc.value.status_code == 403

    # Manager calling manager endpoint -> Passes
    result_m = await manager_checker(manager)
    assert result_m.id == manager.id

    # Manager calling admin-only endpoint -> 403 Forbidden
    with pytest.raises(HTTPException) as exc:
        await admin_checker(manager)
    assert exc.value.status_code == 403

    # Admin calling admin endpoint -> Passes
    result_a = await admin_checker(admin)
    assert result_a.id == admin.id


@pytest.mark.asyncio
async def test_export_import_csv_rbac_guard():
    export_guard = require_role([UserRole.ADMIN, UserRole.SALES_MANAGER])

    agent = User(
        id=uuid.uuid4(),
        phone="09120000001",
        full_name="Agent",
        role=UserRole.SALES_AGENT,
        is_active=True,
    )
    manager = User(
        id=uuid.uuid4(),
        phone="09120000002",
        full_name="Manager",
        role=UserRole.SALES_MANAGER,
        is_active=True,
    )

    # Sales agent trying to export/import CSV must be denied with 403 Forbidden
    with pytest.raises(HTTPException) as exc:
        await export_guard(agent)
    assert exc.value.status_code == 403
    assert "شما مجوز دسترسی به این منبع یا عملیات را ندارید" in exc.value.detail

    # Sales manager has access to CSV export/import
    verified_user = await export_guard(manager)
    assert verified_user.id == manager.id
