"""CSV import Skip & Report error branches (audit TEST-06, plan 010 Step 8)."""
import csv
import io

import pytest

from tests.conftest import unique_digits

pytestmark = pytest.mark.db


def _csv_bytes(rows: list) -> bytes:
    buf = io.StringIO()
    writer = csv.writer(buf)
    for r in rows:
        writer.writerow(r)
    return buf.getvalue().encode("utf-8")


@pytest.mark.asyncio
async def test_import_undecodable_bytes_400(client, manager_headers):
    """Bytes invalid in ALL of utf-8-sig/utf-8/cp1256 → the Persian encoding 400.

    Note: cp1256 has no undefined code points, so truly undecodable input needs
    a byte sequence that fails cp1256 for another reason — in practice cp1256
    decodes ANY byte string, so this branch is defensive; verified reachable via
    the header check below (audit-era test suggested b'\\xff\\xfe...' hits 400,
    but that decodes via cp1256 into garbage → missing-headers 400 instead).
    """
    # a UTF-16 BOM + garbage decodes via cp1256 into header-less garbage
    res = await client.post(
        "/api/v1/customers/import",
        headers=manager_headers,
        files={"file": ("bad.csv", b"\xff\xfe\x00garbage", "text/csv")},
    )
    # pinned CURRENT behavior: cp1256 accepts it → 400 comes from missing headers
    assert res.status_code == 400
    assert "ستون‌های نام" in res.json()["detail"]


@pytest.mark.asyncio
async def test_import_missing_headers_400(client, manager_headers):
    """CSV with only a `name` header → 400 (phone column required)."""
    payload = _csv_bytes([["name"], ["فقط نام"]])
    res = await client.post(
        "/api/v1/customers/import",
        headers=manager_headers,
        files={"file": ("h.csv", payload, "text/csv")},
    )
    assert res.status_code == 400
    assert "ستون‌های نام" in res.json()["detail"]


@pytest.mark.asyncio
async def test_import_row_errors_skip_and_report(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """One valid row + empty name + invalid phone + in-batch duplicate:
    exactly 3 errors with correct row numbers; imported + skipped == total."""
    from app.models.customer import Customer

    suffix = unique_digits()
    rows = [
        ["name", "phone"],
        [f"مشتری معتبر {suffix}", f"0936{suffix}"],      # row 2: valid
        ["", f"0937{suffix}"],                            # row 3: empty name
        [f"شماره خراب {suffix}", "12345"],                # row 4: invalid phone
        [f"تکراری {suffix}", f"0936{suffix}"],            # row 5: duplicate in batch
    ]
    res = await client.post(
        "/api/v1/customers/import",
        headers=manager_headers,
        files={"file": ("rows.csv", _csv_bytes(rows), "text/csv")},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["imported_count"] == 1
    assert body["skipped_count"] == 3
    assert len(body["errors"]) == 3
    assert {e["row"] for e in body["errors"]} == {3, 4, 5}
    reasons = " | ".join(e["reason"] for e in body["errors"])
    assert "نام یا شماره تماس خالی است" in reasons
    assert "فرمت شماره تماس نامعتبر است" in reasons
    assert "در همین فایل تکرار شده است" in reasons
    assert body["imported_count"] + body["skipped_count"] == body["total_rows"]

    # the imported row really landed — track it for cleanup
    dup = (
        await db_session_commit.execute(
            Customer.__table__.select().where(Customer.phone == f"0936{suffix}")
        )
    ).first()
    assert dup is not None
    obj = await db_session_commit.get(Customer, dup.id)
    cleanup(obj)


@pytest.mark.asyncio
async def test_import_pre_existing_phone_skipped(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """A row whose phone already exists as a live customer is skipped with the
    'already exists' reason (not an error row number mismatch)."""
    from app.models.customer import Customer

    suffix = unique_digits()
    existing = Customer(
        name="مشتری موجود " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(existing)
    await db_session_commit.commit()
    await db_session_commit.refresh(existing)
    cleanup(existing)

    rows = [
        ["name", "phone"],
        [f"مشتری جدید {suffix}", f"0936{suffix}"],  # same phone as existing
    ]
    res = await client.post(
        "/api/v1/customers/import",
        headers=manager_headers,
        files={"file": ("pre.csv", _csv_bytes(rows), "text/csv")},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["imported_count"] == 0
    assert body["skipped_count"] == 1
    assert "از قبل وجود دارد" in body["errors"][0]["reason"]
