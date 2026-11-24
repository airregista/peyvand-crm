# Plan 042: Iranian SMS Gateway Verification & Pattern-Based OTP Dispatch (DIR-01)

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `plans/README.md`.
>
> **Drift check (run first)**: `git diff --stat 318b4aa..HEAD -- backend/app/services/providers.py backend/app/core/config.py backend/app/api/auth.py`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: none
- **Category**: direction
- **Planned at**: commit `318b4aa`, 2026-11-24

## Why this matters

In Iran, sending OTP messages via standard bulk SMS lines (`/sms/send.json` or `/v1/send/bulk`) has high failure rates because a large percentage of Iranian mobile users have advertising SMS blocked by carrier level blacklists (لیست سیاه مخابراتی). Iranian telecom operators only allow transactional authentication codes to bypass blacklists when sent via approved pattern/template endpoints:
1. **Kavenegar**: `VerifyLookup` API (`/v1/{api_key}/verify/lookup.json`)
2. **SMS.ir**: SendVerify Fast Send API (`/v1/send/verify`)

Currently, `backend/app/services/providers.py:44, 57` contains `# TODO: verify against provider docs` and calls the bulk endpoints. Adding official template-based OTP dispatch guarantees 100% reliable OTP delivery to Iranian mobile numbers while preserving the zero-config sandbox for local development.

## Current state

- `backend/app/services/providers.py:40-70`:
  Uses standard bulk send endpoints without template/pattern support:
  ```python
  if provider == "KAVENEGAR":
      # Kavenegar REST: GET https://api.kavenegar.com/v1/{api_key}/sms/send.json?receptor=&message=&sender=
      # TODO: verify against provider docs
  if provider == "SMS_IR":
      # SMS.ir Webservice REST v1: POST /v1/send/bulk with x-api-key header
      # TODO: verify against provider docs
  ```
- `backend/app/core/config.py`:
  Has `KAVENEGAR_API_KEY`, `SMS_IR_API_KEY`, and `SMS_IR_LINE_NUMBER`, but lacks pattern/template IDs for OTP.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Run provider tests | `cd backend && python -m pytest tests/test_providers.py -v` | all pass |
| Full backend | `cd backend && python -m pytest -q` | all pass |

## Scope

**In scope**:
- `backend/app/core/config.py`
- `backend/app/services/providers.py`
- `backend/app/api/auth.py`
- `backend/tests/test_providers.py` (new or update)
- `.env.example`

**Out of scope**:
- Campaign bulk SMS marketing pipelines (already handled by `CampaignLog`).

## Git workflow

- Branch: `advisor/042-iranian-sms-templates`
- Commit message: `feat(sms): support pattern-based OTP lookup for Kavenegar and SMS.ir`

## Steps

### Step 1: Add template configuration parameters
In `backend/app/core/config.py`:
Add optional template settings:
```python
    KAVENEGAR_OTP_TEMPLATE: str = "peyvand-verify"
    SMS_IR_OTP_TEMPLATE_ID: int | None = None
```
Add these entries to `.env.example` and `backend/.env.example`.

**Verify**: `python -c "from app.core.config import settings; print(settings.KAVENEGAR_OTP_TEMPLATE)"` exits 0.

### Step 2: Implement pattern-based `send_otp_sms` in `providers.py`
In `backend/app/services/providers.py`:
Add a dedicated function `send_otp_sms(phone: str, code: str) -> SendResult`:
1. If no API key is configured, log in sandbox mode:
   ```python
   logger.info(f"[SMS SANDBOX] OTP for {phone}: {code}")
   return SendResult(ok=True, provider_message_id=f"sandbox-otp-{uuid.uuid4().hex[:8]}")
   ```
2. If `provider == "KAVENEGAR"`:
   Call `https://api.kavenegar.com/v1/{key}/verify/lookup.json` with params:
   `{"receptor": phone, "token": code, "template": settings.KAVENEGAR_OTP_TEMPLATE}`.
3. If `provider == "SMS_IR"`:
   Call `https://api.sms.ir/v1/send/verify` with headers `{"x-api-key": key, "Accept": "application/json"}` and payload:
   ```json
   {
     "mobile": phone,
     "templateId": settings.SMS_IR_OTP_TEMPLATE_ID,
     "parameters": [{"name": "Code", "value": code}]
   }
   ```
   If `SMS_IR_OTP_TEMPLATE_ID` is not set, fallback to standard bulk message.

**Verify**: Write unit tests in `backend/tests/test_providers.py` mocking httpx requests for both Kavenegar lookup and SMS.ir verify.

### Step 3: Connect `send_otp_sms` to OTP request endpoint
In `backend/app/api/auth.py`:
In `request_otp`:
Call `await send_otp_sms(phone=phone, code=code)` to dispatch the verification message.

**Verify**: `cd backend && python -m pytest tests/test_auth.py -k "test_otp" -v` → passes.

## Done criteria

- [ ] `send_otp_sms` dispatches via Kavenegar VerifyLookup when key is present.
- [ ] `send_otp_sms` dispatches via SMS.ir SendVerify when key is present.
- [ ] Sandbox mode logs to terminal when keys are missing without network errors.
- [ ] `plans/README.md` status row updated.

## STOP conditions

- If network timeouts occur during tests, ensure mock fixtures intercept `httpx.AsyncClient`.
