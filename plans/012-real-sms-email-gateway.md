# Plan 012: Real SMS/email gateway + honest campaign delivery with per-recipient logs

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the files below; confirm the excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2 (direction D1 — bootcamp-mandatory feature, currently simulated)
- **Effort**: M (coarse — grows if provider API is awkward)
- **Risk**: MED (external network; provider keys live in env; rate limits. Sandbox fallback must remain for keyless dev)
- **Depends on**: plan 007 (campaign state machine) — its idempotency/FAILED semantics are the foundation
- **Category**: direction
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

The bootcamp requirements make real SMS/email + manager-run campaigns **mandatory** (§۲.۷), and the provider choice is pre-narrowed (§۴: Kavenegar/SMS.ir + Pakat). Today "sent" means `print()` + `sleep`: OTP codes go to stdout, and `dispatch_campaign_batch` marks `sent_count = total_recipients` with zero delivery — the UI reports fake success counts to managers. The infrastructure is otherwise ready: `CampaignLog` already has `provider_message_id`/`error_message` columns waiting, provider keys are defined in `config.py:20-23` (unread), and ARQ workers exist. This plan ships one real SMS client + one real email client behind the existing call sites, with per-recipient logs and honest counts.

## Current state

- Worker stubs — `backend/app/workers/tasks.py`:
  ```python
  async def send_sms_task(ctx, phone, message): print(...); await asyncio.sleep(0.1); return {"status": "sent", ...}
  async def send_email_task(ctx, email, subject, message): print(...); await asyncio.sleep(0.1); return {"status": "sent", ...}
  # dispatch_campaign_batch: sleep(0.5); sent_count = total_recipients; COMPLETED  (plan 007 rewrote guards around this)
  ```
- OTP "delivery" — `backend/app/services/otp_service.py:45-48` — `print(f"[SMS Gateway Mock] ...")` then returns code.
- Provider keys defined but unread — `backend/app/core/config.py:20-23`: `KAVENEGAR_API_KEY`, `SMS_IR_API_KEY`, `SMS_IR_LINE_NUMBER`, `PAKAT_API_KEY` (values live in `backend/.env`; never quote them anywhere).
- `backend/app/models/campaign.py:62-71` — Campaign has `sent_count`, `failed_count` (unused); `:103-115` — `CampaignLog(campaign_id, recipient, channel, provider_message_id, error_message, status...)` table exists with no writer.
- `backend/app/api/campaigns.py:96` — launches enqueue `dispatch_campaign_batch` (post-plan-007 order: SENDING commit → enqueue).
- Requirements grounding: `docs/01-requirements/bootcamp-requirements.md:45-47` (SMS/email mandatory), `:49-51` (automation = bonus), provider shortlist at §۴.
- Log conventions: plan 009 establishes `logging` + masked phones; follow it.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| New tests | `python -m pytest tests/test_provider_dispatch.py -q` | pass |
| Sandbox smoke (no keys) | run worker + launch a test campaign via API | COMPLETED with sent_count==total (sandbox path) |

## Scope

**In scope**:
- `backend/app/services/providers.py` (create) — SMS + email provider abstraction, sandbox fallback
- `backend/app/workers/tasks.py` — call providers; per-recipient loop; CampaignLog writes; honest counts
- `backend/app/services/otp_service.py` — route OTP sends through the same SMS provider
- `backend/app/core/config.py` — add `SMS_PROVIDER` setting (which key wins when several are set)
- `backend/tests/test_provider_dispatch.py` (create)

**Out of scope** (do NOT touch):
- Campaign launch endpoint/state machine (plan 007 owns it)
- `.env` values (never edit; document key names only)
- SMS rate-limiting/IP throttling (plans/004 area; per-phone limit exists)
- Automation `send_sms`/`send_email` action internals (they enqueue the same worker tasks — they get real delivery for free)
- No new dependencies unless the provider SDK requires one — prefer plain `httpx` calls to provider REST APIs (httpx already in requirements)

## Git workflow

No git repo. If git exists: branch `advisor/012-real-gateway`, one commit: `feat: real SMS/email providers with per-recipient campaign logs and honest counts`.

## Steps

### Step 1: Provider module

Create `backend/app/services/providers.py`:

```python
"""SMS/Email providers. Selection: explicit SMS_PROVIDER setting, else first set key.
Sandbox mode (no keys): log-only delivery, returns a fake provider id — dev/test safe.
"""
import logging

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


class SendResult:
    def __init__(self, ok: bool, provider_message_id: str | None = None, error: str | None = None):
        self.ok = ok
        self.provider_message_id = provider_message_id
        self.error = error


def _active_sms_provider() -> str | None:
    explicit = getattr(settings, "SMS_PROVIDER", None)
    if explicit and explicit != "mock" and getattr(settings, explicit.replace("-", "_") + "_API_KEY", None):
        return explicit
    for name in ("KAVENEGAR", "SMS_IR"):
        if getattr(settings, f"{name}_API_KEY", None):
            return name
    return None  # sandbox


async def send_sms(phone: str, message: str) -> SendResult:
    """Deliver one SMS. Sandbox (no keys): log masked phone, succeed with fake id."""
    masked = phone[:4] + "****" + phone[-2:] if len(phone) >= 6 else "***"
    provider = _active_sms_provider()
    if provider is None:
        logger.info("[SMS sandbox] dispatch to %s (%d chars)", masked, len(message))
        return SendResult(ok=True, provider_message_id="sandbox-" + masked)

    try:
        if provider == "KAVENEGAR":
            # Kavenegar REST: GET https://api.kavenegar.com/v1/{api_key}/sms/send.json?receptor=&message=&sender=
            key = settings.KAVENEGAR_API_KEY
            async with httpx.AsyncClient(timeout=15) as client:
                r = await client.get(
                    f"https://api.kavenegar.com/v1/{key}/sms/send.json",
                    params={"receptor": phone, "message": message},
                )
                r.raise_for_status()
                data = r.json()
            mid = str(data.get("entries", [{}])[0].get("messageid", ""))
            return SendResult(ok=True, provider_message_id=mid)
        if provider == "SMS_IR":
            # SMS.ir Webservice REST v1: POST /v1/send/bulk with x-api-key header
            key = settings.SMS_IR_API_KEY
            async with httpx.AsyncClient(timeout=15) as client:
                r = await client.post(
                    "https://api.sms.ir/v1/send/bulk",
                    headers={"x-api-key": key, "Accept": "application/json"},
                    json={
                        "lineNumber": settings.SMS_IR_LINE_NUMBER,
                        "messageText": message,
                        "mobiles": [phone],
                    },
                )
                r.raise_for_status()
                data = r.json()
            mid = str(data.get("data", {}).get("messageId", ""))
            return SendResult(ok=True, provider_message_id=mid)
        return SendResult(ok=False, error=f"unknown provider {provider}")
    except Exception as exc:
        logger.warning("SMS send via %s failed for %s: %s", provider, masked, exc)
        return SendResult(ok=False, error=str(exc))


async def send_email(to_email: str, subject: str, message: str) -> SendResult:
    """Email delivery: SMTP settings exist in env; sandbox if SMTP_HOST unset.

    Use aiosmtplib? Not in requirements — use the stdlib smtplib in a thread (no new dep).
    """
    import asyncio
    import smtplib
    from email.mime.text import MIMEText

    host = getattr(settings, "SMTP_HOST", None)
    if not host:
        logger.info("[Email sandbox] dispatch to <omitted> subject=%s", subject[:30])
        return SendResult(ok=True, provider_message_id="sandbox-email")

    def _send():  # stdlib smtplib is sync — run in a worker thread
        msg = MIMEText(message, "plain", "utf-8")
        msg["Subject"] = subject
        msg["From"] = getattr(settings, "SMTP_USER", "") or "peyvand@local"
        msg["To"] = to_email
        port = int(getattr(settings, "SMTP_PORT", 587) or 587)
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.starttls()
            user = getattr(settings, "SMTP_USER", None)
            pwd = getattr(settings, "SMTP_PASS", None)
            if user and pwd:
                server.login(user, pwd)
            server.send_message(msg)

    try:
        await asyncio.to_thread(_send)
        return SendResult(ok=True, provider_message_id=None)
    except Exception as exc:
        logger.warning("Email send failed: %s", exc)
        return SendResult(ok=False, error=str(exc))
```

CAUTION: the two REST endpoint shapes (Kavenegar GET /sms/send.json; SMS.ir POST /v1/send/bulk with `x-api-key`) are the providers' documented public APIs; verify against current docs if a call fails in sandbox-less testing. If unsure of a detail, keep the sandbox path authoritative and mark the provider call with `# TODO: verify against provider docs` — do NOT guess wildly.

Add `SMS_PROVIDER: str | None = None` to `config.py` (env-overridable; see DX note that config uses `extra="ignore"`).

**Verify**: `python -c "from app.services.providers import send_sms; print('ok')"` → ok.

### Step 2: Wire send_sms_task / send_email_task

Rewrite the two worker tasks to call the providers and return honest results:

```python
async def send_sms_task(ctx: Dict[str, Any], phone: str, message: str) -> Dict[str, Any]:
    from app.services.providers import send_sms
    result = await send_sms(phone, message)
    return {"status": "sent" if result.ok else "failed", "phone": phone,
            "provider_message_id": result.provider_message_id, "error": result.error}


async def send_email_task(ctx: Dict[str, Any], email: str, subject: str, message: str) -> Dict[str, Any]:
    from app.services.providers import send_email
    result = await send_email(email, subject, message)
    return {"status": "sent" if result.ok else "failed", "email": email,
            "provider_message_id": result.provider_message_id, "error": result.error}
```

**Verify**: `python -c "from app.workers.tasks import send_sms_task; print('ok')"` → ok.

### Step 3: OTP through the provider

In `backend/app/services/otp_service.py:45-48`, replace the bare print:

```python
        # Deliver via provider (sandbox falls back to log-only). NEVER log the code.
        from app.services.providers import send_sms
        result = await send_sms(phone, f"کد ورود شما به پیوند: {code}")
        if not result.ok:
            # delivery failed — the OTP is useless; surface 502 so the user retries
            from fastapi import HTTPException
            raise HTTPException(status_code=502, detail="ارسال پیامک موفق نبود. لطفاً دوباره تلاش کنید.")
```

Note the dev-mode deterministic code branch (plan 005's `DEV_OTP_BYPASS`) still skips delivery? Check the flow: in dev-bypass mode the user doesn't need the SMS. Keep delivery attempt regardless (harmless in sandbox) OR skip when bypass active — choose skip-with-comment for cleanliness:

```python
        if settings.DEV_OTP_BYPASS and phone in [...]:  # existing branch context
            ...
            return code  # before delivery block — bypass users get no SMS
```

**Verify**: `python -m pytest tests/test_auth_rbac.py -q` → pass (MockRedis tests don't hit providers).

### Step 4: Honest campaign dispatch with per-recipient logs

In `dispatch_campaign_batch` (post-plan-007 shape), replace the sleep+fake-count with a real loop. Design constraints: apply `target_filter.target_type` (mirror preview-count); write one CampaignLog per recipient; update counts incrementally; keep plan 007's status guards.

```python
        # Recipients by target_filter (mirror preview-count logic)
        if (campaign.target_filter or {}).get("target_type") == "leads":
            res_r = await db.execute(select(Lead).where(Lead.deleted_at.is_(None)))
            recipients = [(r.phone, r.full_name) for r in res_r.scalars().all()]
        else:
            res_r = await db.execute(select(Customer).where(Customer.deleted_at.is_(None)))
            recipients = [(r.phone, r.name) for r in res_r.scalars().all()]

        sent = failed = 0
        for phone, _name in recipients:
            outcome = await send_sms(phone, campaign.template_content)
            db.add(CampaignLog(
                campaign_id=campaign.id, recipient=phone, channel="sms",
                provider_message_id=outcome.provider_message_id,
                error_message=outcome.error,
                status="sent" if outcome.ok else "failed",
            ))
            if outcome.ok:
                sent += 1
            else:
                failed += 1
            # incremental progress commit every 25 recipients (avoids long transactions)
            if (sent + failed) % 25 == 0:
                campaign.sent_count = sent
                campaign.failed_count = failed
                await db.commit()

        campaign.sent_count = sent
        campaign.failed_count = failed
        campaign.status = CampaignStatus.COMPLETED if failed == 0 else CampaignStatus.COMPLETED
        await db.commit()
```

Decisions to make explicit in code comments:
- A campaign with some failures still COMPLETES (partial success is normal for SMS); `failed_count` carries the truth. If the product wants FAILED when >X% fail, that's a policy tweak — note as follow-up.
- Concurrency: sequential awaits are fine for ≤ a few hundred recipients (plan 007's perf note about chunking/semaphore is deferred until a real gateway shows rate limits — add `# perf: chunk/bound when provider rate limits bite`).
- Template personalization ({name} placeholders) — NOT here; templates go verbatim. Note as follow-up.
- Import `CampaignLog` and the provider functions at the top of the function body (matching the file's existing local-import style).

**Verify**: sandbox smoke — with docker up and NO provider keys: launch a campaign via API → poll status → COMPLETED, `sent_count == total_recipients`, and `SELECT count(*) FROM campaign_logs` equals total (use psql or a python one-liner against the dev DB — read-only).

### Step 5: Tests

Create `backend/tests/test_provider_dispatch.py`:

```python
"""Provider dispatch: sandbox path + honest campaign accounting (D1)."""
from unittest.mock import AsyncMock, patch

import pytest

from app.services.providers import SendResult, send_sms


@pytest.mark.asyncio
async def test_sandbox_sms_succeeds_without_keys(monkeypatch):
    monkeypatch.setattr("app.core.config.settings.KAVENEGAR_API_KEY", None)
    monkeypatch.setattr("app.core.config.settings.SMS_IR_API_KEY", None)
    out = await send_sms("09361112233", "hello")
    assert out.ok and out.provider_message_id.startswith("sandbox-")


@pytest.mark.asyncio
async def test_provider_failure_returns_error_not_raise(monkeypatch):
    monkeypatch.setattr("app.core.config.settings.KAVENEGAR_API_KEY", "dummy")
    with patch("app.services.providers.httpx.AsyncClient") as mc:
        mc.return_value.__aenter__ = AsyncMock(side_effect=RuntimeError("net down"))
        out = await send_sms("09361112233", "hello")
    assert not out.ok and out.error


def _campaign_stub(total=3):
    from app.models.campaign import Campaign, CampaignStatus
    import uuid as u
    c = Campaign(title="t", channel="sms", template_content="x",
                 status=CampaignStatus.SENDING, total_recipients=total, sent_count=0,
                 author_id=u.uuid4())
    c.id = u.uuid4()
    return c
```

(If mocking settings attributes fights pydantic-settings immutability, patch the provider module's view instead: `monkeypatch.setattr("app.services.providers._active_sms_provider", lambda: None)` — choose whichever works and keep it consistent.)

**Verify**: `python -m pytest tests/test_provider_dispatch.py -q` → pass; full suite green.

### Step 6: Documentation touch

In `backend/.env.example`, annotate the provider keys (names only, no values):

```
# SMS providers — set ONE key to go live; none set = sandbox (log-only delivery)
# SMS_PROVIDER=KAVENEGAR   (optional explicit selection)
```

Update `docs/05-deployment` note is plan 021's job — don't touch it here.

## Test plan

- Sandbox send: ok + fake id, no network.
- Provider failure: SendResult(error=...) not an exception (worker must not crash per recipient).
- Sandbox campaign smoke (Step 4 manual): CampaignLog rows written, counts honest.
- OTP path: existing auth tests green; manual dev-login still works in bypass mode.

## Done criteria

- [ ] `providers.py` with send_sms/send_email; sandbox when no keys; KAVENEGAR/SMS_IR wired
- [ ] Worker tasks return honest sent/failed; CampaignLog row per recipient
- [ ] OTP uses provider; bypass users skip delivery
- [ ] `python -m pytest -q` all pass; sandbox campaign smoke recorded
- [ ] `plans/README.md` row updated

## STOP conditions

- Provider REST shapes rejected at runtime and no sandbox available to test — keep sandbox authoritative, report the provider call as TODO-verify, do not invent retry loops.
- `CampaignLog` model fields differ from the audit description — read `models/campaign.py` and adapt column names.
- Adding the OTP provider call breaks existing OTP tests in ways fixtures can't absorb — report.

## Maintenance notes

- Provider SDK drift: these are plain REST calls — revisit when provider APIs change; the sandbox path is the contract tests rely on.
- Future: delivery receipts (status polling) belong in a new worker task; CampaignLog.provider_message_id is the join key.
- Reviewers: confirm NO log line contains an OTP code or full phone (plan 009 conventions).
