"""SMS/Email providers. Selection: explicit SMS_PROVIDER setting, else first set key.
Sandbox mode (no keys): log-only delivery, returns a fake provider id — dev/test safe.
"""
import asyncio
import logging
import smtplib
from email.mime.text import MIMEText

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
            # TODO: verify against provider docs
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
            # TODO: verify against provider docs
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
    """Email delivery via stdlib smtplib in a worker thread (no new dep). Sandbox if SMTP_HOST unset."""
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
