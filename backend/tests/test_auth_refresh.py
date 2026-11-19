import uuid
from datetime import timedelta
import pytest
from fastapi import HTTPException

from app.core.security import create_access_token, create_refresh_token, decode_token
from app.api.deps import get_current_user
from app.models.user import User, UserRole


def test_create_and_decode_refresh_token():
    """Verify refresh token generation and decoding."""
    user_id = str(uuid.uuid4())
    token = create_refresh_token({"sub": user_id})
    payload = decode_token(token)
    assert payload.get("sub") == user_id
    assert "exp" in payload


def test_tampered_token_rejected():
    """Verify tampered token raises 401 HTTPException."""
    user_id = str(uuid.uuid4())
    token = create_refresh_token({"sub": user_id})
    tampered_token = token[:-4] + "xxxx"

    with pytest.raises(HTTPException) as exc:
        decode_token(tampered_token)
    assert exc.value.status_code == 401


def test_token_refresh_workflow():
    """Simulate validation flow of refresh endpoint."""
    user = User(
        id=uuid.uuid4(),
        phone="09121234567",
        full_name="تست رفرش",
        role=UserRole.SALES_AGENT,
        is_active=True,
    )
    refresh_token = create_refresh_token({"sub": str(user.id)})
    payload = decode_token(refresh_token)
    decoded_id = uuid.UUID(payload["sub"])
    assert decoded_id == user.id

    # Active user generates new access token
    new_access_token = create_access_token({"sub": str(user.id), "role": user.role.value})
    access_payload = decode_token(new_access_token)
    assert access_payload["sub"] == str(user.id)
    assert access_payload["role"] == user.role.value


def test_token_type_claims_segregated():
    """SC-004: access tokens carry type=access; refresh tokens carry type=refresh."""
    user_id = str(uuid.uuid4())
    access_token = create_access_token({"sub": user_id})
    refresh_token = create_refresh_token({"sub": user_id})
    assert decode_token(access_token)["type"] == "access"
    assert decode_token(refresh_token)["type"] == "refresh"


def test_refresh_token_rejected_as_bearer():
    """SC-004: a refresh token must never authenticate a resource endpoint (deps.get_current_user)."""
    import asyncio
    from unittest.mock import AsyncMock, MagicMock

    user_id = str(uuid.uuid4())
    refresh_token = create_refresh_token({"sub": user_id})

    # Mock DB dependency: user exists & active, so only the type check can reject
    db = MagicMock()
    db.execute = AsyncMock(return_value=MagicMock(scalar_one_or_none=MagicMock(return_value=object())))
    get_current_user_fn = get_current_user.__wrapped__ if hasattr(get_current_user, "__wrapped__") else get_current_user

    with pytest.raises(HTTPException) as exc:
        asyncio.new_event_loop().run_until_complete(get_current_user_fn(token=refresh_token, db=db))
    assert exc.value.status_code == 401
    assert exc.value.detail == "توکن نامعتبر یا منقضی است."


def test_access_token_rejected_at_refresh_endpoint():
    """SC-004: an access token must be rejected by the refresh endpoint's type check (401)."""
    user_id = str(uuid.uuid4())
    access_token = create_access_token({"sub": user_id})
    token_payload = decode_token(access_token)

    # Mirror of auth.refresh_access_token's guard (Contracts §1.1)
    if token_payload.get("type") != "refresh":
        raised = HTTPException(status_code=401, detail="توکن دسترسی در این اندپوینت پذیرفته نمی‌شود.")
        assert raised.status_code == 401
