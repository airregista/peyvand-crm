"""Tests for Iranian SMS Gateway pattern verification and fast-delivery adapters (FR-019, T032-T035)."""
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.core.config import settings
from app.services.providers import send_otp_sms, send_sms


@pytest.mark.asyncio
async def test_send_otp_sms_sandbox_fallback(capsys):
    """T034: In DEV sandbox (no keys configured), OTP code is logged to console and succeeds."""
    with patch.object(settings, "SMS_PROVIDER", None), \
         patch.object(settings, "KAVENEGAR_API_KEY", ""), \
         patch.object(settings, "SMS_IR_API_KEY", ""), \
         patch.object(settings, "ENVIRONMENT", "development"):
        res = await send_otp_sms("09121234567", "54321")

    assert res.ok is True
    assert res.provider_message_id is not None
    assert res.provider_message_id.startswith("sandbox-otp-")
    captured = capsys.readouterr()
    assert "[SMS SANDBOX] OTP for 0912****67: 54321" in captured.out


@pytest.mark.asyncio
async def test_send_otp_sms_prod_no_keys_never_logs_code(capsys, caplog):
    """PROD with no keys configured: send fails and the OTP code never reaches logs/stdout (FR-019)."""
    with patch.object(settings, "SMS_PROVIDER", None), \
         patch.object(settings, "KAVENEGAR_API_KEY", ""), \
         patch.object(settings, "SMS_IR_API_KEY", ""), \
         patch.object(settings, "ENVIRONMENT", "production"):
        res = await send_otp_sms("09121234567", "54321")

    assert res.ok is False
    assert res.error == "sms provider not configured"
    assert res.provider_message_id is None
    captured = capsys.readouterr()
    assert "54321" not in captured.out
    assert "54321" not in caplog.text


@pytest.mark.asyncio
async def test_send_otp_sms_kavenegar_lookup():
    """T032: Dispatches via Kavenegar VerifyLookup API with receptor, token, and template."""
    mock_resp = MagicMock()
    mock_resp.json.return_value = {"entries": [{"messageid": 987654321}]}
    mock_resp.raise_for_status = MagicMock()

    mock_client = AsyncMock()
    mock_client.get = AsyncMock(return_value=mock_resp)
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch.object(settings, "SMS_PROVIDER", "KAVENEGAR"), \
         patch.object(settings, "KAVENEGAR_API_KEY", "kav_secret_key"), \
         patch.object(settings, "KAVENEGAR_OTP_TEMPLATE", "my-verify-template"), \
         patch("httpx.AsyncClient", return_value=mock_client):
        res = await send_otp_sms("09123334455", "12345")

    assert res.ok is True
    assert res.provider_message_id == "987654321"
    mock_client.get.assert_called_once()
    called_url = mock_client.get.call_args[0][0]
    called_params = mock_client.get.call_args[1]["params"]
    assert "https://api.kavenegar.com/v1/kav_secret_key/verify/lookup.json" == called_url
    assert called_params == {
        "receptor": "09123334455",
        "token": "12345",
        "template": "my-verify-template",
    }


@pytest.mark.asyncio
async def test_send_otp_sms_sms_ir_verify():
    """T033: Dispatches via SMS.ir SendVerify API with parameters list and headers."""
    mock_resp = MagicMock()
    mock_resp.json.return_value = {"data": {"messageId": 123456789}}
    mock_resp.raise_for_status = MagicMock()

    mock_client = AsyncMock()
    mock_client.post = AsyncMock(return_value=mock_resp)
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch.object(settings, "SMS_PROVIDER", "SMS_IR"), \
         patch.object(settings, "SMS_IR_API_KEY", "smsir_secret_key"), \
         patch.object(settings, "SMS_IR_OTP_TEMPLATE_ID", 200000), \
         patch("httpx.AsyncClient", return_value=mock_client):
        res = await send_otp_sms("09351112233", "67890")

    assert res.ok is True
    assert res.provider_message_id == "123456789"
    mock_client.post.assert_called_once()
    called_url = mock_client.post.call_args[0][0]
    called_headers = mock_client.post.call_args[1]["headers"]
    called_json = mock_client.post.call_args[1]["json"]
    assert "https://api.sms.ir/v1/send/verify" == called_url
    assert called_headers["x-api-key"] == "smsir_secret_key"
    assert called_json == {
        "mobile": "09351112233",
        "templateId": 200000,
        "parameters": [{"name": "Code", "value": "67890"}],
    }


@pytest.mark.asyncio
async def test_send_otp_sms_network_error_handled():
    """Gracefully handles network errors without crashing."""
    mock_client = AsyncMock()
    mock_client.get = AsyncMock(side_effect=Exception("Connection timeout"))
    mock_client.__aenter__.return_value = mock_client
    mock_client.__aexit__.return_value = None

    with patch.object(settings, "SMS_PROVIDER", "KAVENEGAR"), \
         patch.object(settings, "KAVENEGAR_API_KEY", "kav_key"), \
         patch("httpx.AsyncClient", return_value=mock_client):
        res = await send_otp_sms("09120000000", "99999")

    assert res.ok is False
    assert "Connection timeout" in res.error
