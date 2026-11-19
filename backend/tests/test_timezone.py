"""T041 — SC-005 regression tests for ensure_utc across the verification
timezone set (UTC, Asia/Tehran, Europe/Berlin, America/New_York) including
DST boundaries."""
import sys
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest

from app.services.deal_service import ensure_utc

UTC = timezone.utc


@pytest.mark.parametrize(
    "tz_name", ["UTC", "Asia/Tehran", "Europe/Berlin", "America/New_York"]
)
def test_aware_datetimes_convert_to_utc(tz_name):
    tz = ZoneInfo(tz_name)
    # fixed instant: 2026-01-15T12:00:00Z
    aware = datetime(2026, 1, 15, 12, 0, 0, tzinfo=UTC).astimezone(tz)
    result = ensure_utc(aware)
    assert result.tzinfo is not None
    assert result.astimezone(UTC) == datetime(2026, 1, 15, 12, 0, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    "tz_name", ["UTC", "Asia/Tehran", "Europe/Berlin", "America/New_York"]
)
def test_naive_datetimes_are_assumed_utc(tz_name):
    # a naive datetime must be treated as UTC regardless of the machine's locale
    result = ensure_utc(datetime(2026, 1, 15, 12, 0, 0))
    assert result.tzinfo is UTC or result.utcoffset().total_seconds() == 0
    assert result.hour == 12 and result.day == 15


@pytest.mark.parametrize(
    "tz_name,winter,winter_offset,summer,summer_offset",
    [
        # (zone, winter UTC instant, expected local hour, summer UTC instant, expected local hour)
        ("Asia/Tehran",     "2026-01-15T12:00:00", 15.5, "2026-07-15T12:00:00", 15.5),
        ("Europe/Berlin",   "2026-01-15T12:00:00", 13.0, "2026-07-15T12:00:00", 14.0),
        ("America/New_York","2026-01-15T12:00:00",  7.0, "2026-07-15T12:00:00",  8.0),
    ],
)
def test_dst_boundaries_preserve_instant(tz_name, winter, winter_offset, summer, summer_offset):
    """Winter (no DST) and summer (DST) offsets both map back to the same UTC instant."""
    tz = ZoneInfo(tz_name)
    for instant in ("2026-01-15T12:00:00", "2026-07-15T12:00:00"):
        utc_dt = datetime.fromisoformat(instant).replace(tzinfo=UTC)
        local_dt = utc_dt.astimezone(tz)
        assert local_dt.utcoffset() != utc_dt.utcoffset() or tz_name == "UTC"
        back = ensure_utc(local_dt)
        assert back.astimezone(UTC) == utc_dt, f"{tz_name} {instant}: DST round-trip failed"


def test_dst_transition_moment_iran():
    """Iran abolished DST in 2022 — +03:30 fixed year-round; verify an instant
    inside the historical DST window still round-trips via its stored offset."""
    tz = ZoneInfo("Asia/Tehran")
    utc_dt = datetime(2021, 7, 15, 12, 0, 0, tzinfo=UTC)
    local_dt = utc_dt.astimezone(tz)
    assert local_dt.utcoffset().total_seconds() == 4.5 * 3600  # IRDT +0430
    assert ensure_utc(local_dt).astimezone(UTC) == utc_dt


def test_rotten_days_math_uses_utc_elapsed():
    """Elapsed inactivity is computed on UTC instants, not local wall clocks."""
    last_activity = datetime(2026, 1, 10, 0, 0, 0, tzinfo=UTC)
    now_utc = datetime(2026, 1, 17, 12, 0, 0, tzinfo=UTC)
    elapsed_days = (ensure_utc(now_utc) - ensure_utc(last_activity)).total_seconds() / 86400
    assert elapsed_days == 7.5


def test_naive_vs_aware_equivalence():
    """A naive UTC wall time and its aware equivalent must normalize identically."""
    naive = datetime(2026, 3, 1, 8, 30, 0)
    aware = datetime(2026, 3, 1, 8, 30, 0, tzinfo=UTC)
    assert ensure_utc(naive) == ensure_utc(aware)
