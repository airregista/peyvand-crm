"""Global 500 handler must log the traceback (audit CORRECTNESS-08)."""
import asyncio
import logging
from unittest.mock import MagicMock

from app.main import global_exception_handler


def test_global_handler_logs_and_returns_500(caplog):
    req = MagicMock()
    req.method = "GET"
    req.url.path = "/api/v1/x"

    with caplog.at_level(logging.ERROR):
        loop = asyncio.new_event_loop()
        try:
            resp = loop.run_until_complete(global_exception_handler(req, RuntimeError("boom")))
        finally:
            loop.close()
    assert resp.status_code == 500
    assert any("boom" in rec.message or "Unhandled exception" in rec.message for rec in caplog.records)
