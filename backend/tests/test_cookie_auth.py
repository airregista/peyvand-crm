"""Cookie-token contract (plan 024, closes SEC-12): HttpOnly cookies at
otp/verify + refresh, logout clears, Bearer fallback keeps API clients alive,
CSRF guard blocks forged simple content-types on cookie sessions.
plan 026: logout also revokes token jti into the Redis denylist."""
import json
import uuid

import pytest

from app.core.security import create_access_token, create_refresh_token, decode_token
from app.core.redis import get_redis
from app.main import app

pytestmark = pytest.mark.db

PHONE = "09121234567"  # seeded admin (DEV_BYPASS_PHONES)
DEV_OTP = "12345"


@pytest.fixture
def otp_env(monkeypatch):
    """DEV bypass on + Redis dependency swapped for a per-test in-memory store."""
    monkeypatch.setattr("app.core.config.settings.DEV_OTP_BYPASS", True)

    store: dict = {}

    class FakeRedis:
        async def get(self, key):
            return store.get(key)

        async def set(self, key, value, ex=None):
            store[key] = value

        async def incr(self, key):
            val = int(store.get(key, 0)) + 1
            store[key] = str(val)
            return val

        async def expire(self, key, seconds):
            pass

        async def delete(self, key):
            store.pop(key, None)

        async def exists(self, key):
            return 1 if key in store else 0

    async def fake_get_redis():
        return FakeRedis()

    app.dependency_overrides[get_redis] = fake_get_redis
    yield store
    app.dependency_overrides.pop(get_redis, None)


def _store_otp(store: dict):
    store["otp:" + PHONE] = json.dumps({"code": DEV_OTP, "attempts": 0})


async def _login(client, otp_env) -> None:
    _store_otp(otp_env)
    res = await client.post(
        "/api/v1/auth/otp/verify", json={"phone": PHONE, "code": DEV_OTP}
    )
    assert res.status_code == 200


async def test_otp_verify_sets_httponly_cookies(client, otp_env):
    """Login (otp/verify) sets both cookies, HttpOnly, tokens absent from body."""
    await _login(client, otp_env)
    # re-login with a fresh code: the first verify consumed the OTP
    _store_otp(otp_env)
    res = await client.post(
        "/api/v1/auth/otp/verify", json={"phone": PHONE, "code": DEV_OTP}
    )
    assert res.status_code == 200
    set_cookies = res.headers.get_list("set-cookie")
    assert any(c.startswith("peyvand_access=") and "httponly" in c.lower() for c in set_cookies)
    assert any(c.startswith("peyvand_refresh=") and "httponly" in c.lower() for c in set_cookies)
    body = res.json()
    assert "access_token" not in body and "refresh_token" not in body
    assert body["user"]["phone"] == PHONE

    # Cookies carry real JWTs of the right type
    jar = res.cookies
    assert decode_token(jar.get("peyvand_access"))["type"] == "access"
    assert decode_token(jar.get("peyvand_refresh"))["type"] == "refresh"


async def test_refresh_works_from_cookie_alone(client, otp_env):
    """POST /auth/refresh with no body: refresh cookie → new access cookie."""
    await _login(client, otp_env)

    res = await client.post("/api/v1/auth/refresh")
    assert res.status_code == 200
    body = res.json()
    assert body["ok"] is True
    assert "access_token" not in body
    access_cookies = [c for c in res.headers.get_list("set-cookie") if c.startswith("peyvand_access=")]
    assert access_cookies, "refresh must re-issue the access cookie"
    assert "httponly" in access_cookies[0].lower()


async def test_refresh_without_cookie_rejected(client):
    res = await client.post("/api/v1/auth/refresh")
    assert res.status_code == 401


async def test_wrong_type_refresh_cookie_rejected(client):
    """Contracts §1.1 at the cookie boundary: an access token in the refresh
    cookie must be refused (401 type guard)."""
    access = create_access_token({"sub": str(uuid.uuid4())})
    client.cookies.set("peyvand_refresh", access)
    res = await client.post("/api/v1/auth/refresh")
    assert res.status_code == 401
    assert res.json()["detail"] == "توکن دسترسی در این اندپوینت پذیرفته نمی‌شود."


async def test_logout_clears_cookies(client, otp_env):
    await _login(client, otp_env)
    res = await client.post("/api/v1/auth/logout")
    assert res.status_code == 200
    cleared = " ".join(res.headers.get_list("set-cookie")).lower()
    assert 'peyvand_access=""' in cleared.replace(" ", "")
    assert 'peyvand_refresh=""' in cleared.replace(" ", "")
    # expiry mechanism: max-age=0 on both cookies
    assert cleared.count("max-age=0") == 2


async def test_logout_revokes_access_token(client, otp_env):
    """plan 026: after logout the same access cookie hits the denylist → 401."""
    await _login(client, otp_env)
    res = await client.get("/api/v1/auth/me")
    assert res.status_code == 200

    access_cookie = client.cookies.get("peyvand_access")
    res = await client.post("/api/v1/auth/logout")
    assert res.status_code == 200

    client.cookies.set("peyvand_access", access_cookie)
    res = await client.get("/api/v1/auth/me")
    assert res.status_code == 401
    assert res.json()["detail"] == "توکن نامعتبر یا منقضی است."


async def test_logout_revokes_refresh_token(client, otp_env):
    """plan 026: the refresh jti is revoked too — replaying it at /auth/refresh → 401."""
    await _login(client, otp_env)
    refresh_cookie = client.cookies.get("peyvand_refresh")

    res = await client.post("/api/v1/auth/logout")
    assert res.status_code == 200

    client.cookies.set("peyvand_refresh", refresh_cookie)
    res = await client.post("/api/v1/auth/refresh")
    assert res.status_code == 401


async def test_refresh_rotates_jti(client, otp_env):
    """plan 026: refresh revokes the old refresh jti before issuing new tokens —
    replaying the old cookie → 401, the new cookie → 200."""
    await _login(client, otp_env)
    old_refresh = client.cookies.get("peyvand_refresh")

    res = await client.post("/api/v1/auth/refresh")
    assert res.status_code == 200
    new_refresh = client.cookies.get("peyvand_refresh")

    # replay the old refresh cookie: its jti is now on the denylist
    client.cookies.set("peyvand_refresh", old_refresh)
    res = await client.post("/api/v1/auth/refresh")
    assert res.status_code == 401

    # the rotated cookie from the 200 response still works
    client.cookies.set("peyvand_refresh", new_refresh)
    res = await client.post("/api/v1/auth/refresh")
    assert res.status_code == 200


async def test_bearer_client_unaffected_when_not_logged_out(client, seeded_users):
    """plan 026 guard: a never-revoked Bearer token still authenticates
    (denylist must not over-block)."""
    token = create_access_token(data={"sub": str(seeded_users["manager"].id), "role": "sales_manager"})
    res = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 200
    assert res.json()["phone"] == seeded_users["manager"].phone


async def test_logout_without_cookies_succeeds(client):
    """plan 026: logout with no cookies is idempotent — 200 ok, nothing revoked."""
    res = await client.post("/api/v1/auth/logout")
    assert res.status_code == 200
    assert res.json() == {"ok": True}


async def test_bearer_path_still_authenticates(client, seeded_users):
    """Script/API clients keep working via Authorization header (deps fallback)."""
    token = create_access_token(data={"sub": str(seeded_users["manager"].id), "role": "sales_manager"})
    res = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 200
    assert res.json()["phone"] == seeded_users["manager"].phone


async def test_cookie_path_authenticates(client, otp_env):
    """Browser flow: no Authorization header, session cookie authenticates /auth/me."""
    await _login(client, otp_env)
    res = await client.get("/api/v1/auth/me")  # cookie jar rides automatically
    assert res.status_code == 200
    assert res.json()["phone"] == PHONE


async def test_refresh_token_rejected_as_access_cookie(client):
    """Deps type-guard covers the cookie source: a refresh token must never
    authenticate a resource endpoint even via cookie."""
    refresh = create_refresh_token({"sub": str(uuid.uuid4())})
    client.cookies.set("peyvand_access", refresh)
    res = await client.get("/api/v1/auth/me")
    assert res.status_code == 401
    assert res.json()["detail"] == "توکن نامعتبر یا منقضی است."


async def test_csrf_simple_content_type_blocked(client, otp_env):
    """Cookie-authed POST with text/plain (forgable cross-origin) → 403."""
    await _login(client, otp_env)
    res = await client.post(
        "/api/v1/auth/otp/request",
        content="phone=" + PHONE,
        headers={"Content-Type": "text/plain"},
    )
    assert res.status_code == 403


async def test_csrf_json_passes_with_cookies(client, otp_env):
    await _login(client, otp_env)
    res = await client.post("/api/v1/auth/otp/request", json={"phone": PHONE})
    assert res.status_code == 200


async def test_csrf_bearer_only_not_blocked(client, seeded_users):
    """No cookies → no CSRF surface; the legacy Bearer flow is untouched
    (422 = body parse error, i.e. the guard let it through to the endpoint)."""
    token = create_access_token(data={"sub": str(seeded_users["manager"].id), "role": "sales_manager"})
    res = await client.post(
        "/api/v1/auth/otp/request",
        content="phone=09120000001",
        headers={"Content-Type": "text/plain", "Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 422


async def test_csrf_multipart_with_custom_header_passes(client, seeded_users):
    """Same-origin FormData uploads send X-Requested-With; the middleware lets
    them through (this is the carve-out keeping attachments/CSV import alive)."""
    token = create_access_token(data={"sub": str(seeded_users["manager"].id), "role": "sales_manager"})
    res = await client.post(
        "/api/v1/auth/otp/request",
        content=b"----x",
        headers={
            "Content-Type": "multipart/form-data; boundary=----x",
            "X-Requested-With": "XMLHttpRequest",
            "Authorization": f"Bearer {token}",
        },
    )
    # 422 (missing form fields) proves the CSRF guard did not 403 it
    assert res.status_code == 422
