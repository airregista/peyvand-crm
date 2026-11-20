"""plans/016: purge FK handling (409) + streamed upload caps + content sniffing.

Covers the six cases from the plan:
1. purge blocked for customer with active deals (409, Persian, stays in trash)
2. purge succeeds for customer without dependents
3. oversize upload → 413 via the streamed cap (no Content-Length trust)
4. type-spoofed upload (text declared image/png) → 400 sniff message
5. valid PNG upload → success row
6. absent content-type → 400
"""
import io
import uuid as uuid_mod
from datetime import datetime, timezone

import pytest

pytestmark = pytest.mark.db

PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


def _admin_token(token_factory, admin):
    return {"Authorization": f"Bearer {token_factory(admin)}"}


async def _seed_admin(db_session_commit, cleanup, suffix):
    from app.models.user import User, UserRole

    admin = User(
        phone="0933" + suffix,
        full_name="مدیر پاک‌سازی " + suffix,
        role=UserRole.ADMIN,
        is_active=True,
    )
    db_session_commit.add(admin)
    await db_session_commit.commit()
    await db_session_commit.refresh(admin)
    cleanup(admin)
    return admin


async def _seed_customer(db_session_commit, cleanup, seeded_users, name, suffix, track=True):
    from app.models.customer import Customer

    cust = Customer(
        name=name + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    if track:
        cleanup(cust)
    return cust


async def _soft_delete_customer(client, admin_headers, cust_id):
    del_res = await client.delete(f"/api/v1/customers/{cust_id}", headers=admin_headers)
    assert del_res.status_code == 204


@pytest.mark.asyncio
async def test_purge_blocked_with_active_deal_409(
    client, db_session_commit, seeded_users, token_factory, cleanup
):
    """Case 1: customer + active deal → purge 409 (Persian), record stays in trash."""
    from app.models.deal import Deal

    suffix = uuid_mod.uuid4().hex[:8]
    admin = await _seed_admin(db_session_commit, cleanup, suffix)
    admin_headers = _admin_token(token_factory, admin)
    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری وابسته به معامله ", suffix
    )
    deal = Deal(
        title="معامله بازداشته " + suffix,
        customer_id=cust.id,
        owner_id=admin.id,
        value=1000.0,
        last_activity_at=datetime.now(timezone.utc),
    )
    db_session_commit.add(deal)
    await db_session_commit.commit()
    cleanup(deal)

    await _soft_delete_customer(client, admin_headers, cust.id)
    purge = await client.delete(
        f"/api/v1/trash/customer/{cust.id}/purge", headers=admin_headers
    )
    assert purge.status_code == 409
    assert "معامله فعال" in purge.json()["detail"]

    # record stays in trash
    await db_session_commit.refresh(cust)
    assert cust.deleted_at is not None


@pytest.mark.asyncio
async def test_purge_ok_without_dependents(
    client, db_session_commit, seeded_users, token_factory, cleanup
):
    """Case 2: customer with no deals → purge → gone from DB.

    Note: the customer is NOT tracked by cleanup — the purge under test removes
    it for real; tracking it would make teardown raise ObjectDeletedError.
    """
    suffix = uuid_mod.uuid4().hex[:8]
    admin = await _seed_admin(db_session_commit, cleanup, suffix)
    admin_headers = _admin_token(token_factory, admin)
    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری بدون وابسته ", suffix, track=False
    )

    await _soft_delete_customer(client, admin_headers, cust.id)
    purge = await client.delete(
        f"/api/v1/trash/customer/{cust.id}/purge", headers=admin_headers
    )
    assert purge.status_code == 204

    from sqlalchemy import select

    from app.models.customer import Customer

    row = (
        await db_session_commit.execute(select(Customer).where(Customer.id == cust.id))
    ).scalar_one_or_none()
    assert row is None


@pytest.mark.asyncio
async def test_upload_oversize_streamed_413(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Case 3: >10MB body → 413 from the streamed cap; no Content-Length header trust."""
    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری پیوست حجیم ", uuid_mod.uuid4().hex[:8]
    )
    res = await client.post(
        "/api/v1/attachments/upload",
        headers=manager_headers,
        data={"entity_type": "customer", "entity_id": str(cust.id)},
        files={"file": ("big.png", io.BytesIO(PNG_MAGIC + b"0" * (10 * 1024 * 1024 + 1)), "image/png")},
    )
    assert res.status_code == 413


@pytest.mark.asyncio
async def test_upload_type_spoof_rejected(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Case 4: text bytes declared image/png → 400 sniff message."""
    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری جعل نوع ", uuid_mod.uuid4().hex[:8]
    )
    res = await client.post(
        "/api/v1/attachments/upload",
        headers=manager_headers,
        data={"entity_type": "customer", "entity_id": str(cust.id)},
        files={"file": ("fake.png", io.BytesIO(b"this is plain text, not a png"), "image/png")},
    )
    assert res.status_code == 400
    assert "مطابقت ندارد" in res.json()["detail"]


@pytest.mark.asyncio
async def test_upload_valid_png_accepted(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Case 5: real PNG magic + declared png → success row."""
    from sqlalchemy import select

    from app.models.attachment import Attachment

    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری پیوست سالم ", uuid_mod.uuid4().hex[:8]
    )
    res = await client.post(
        "/api/v1/attachments/upload",
        headers=manager_headers,
        data={"entity_type": "customer", "entity_id": str(cust.id)},
        files={"file": ("ok.png", io.BytesIO(PNG_MAGIC + b"0" * 100), "image/png")},
    )
    assert res.status_code == 200, res.text
    att_id = uuid_mod.UUID(res.json()["attachment_id"])
    row = (
        await db_session_commit.execute(select(Attachment).where(Attachment.id == att_id))
    ).scalar_one()
    assert row.mime_type == "image/png"
    # cleanup row + file
    disk_path = row.file_path
    await db_session_commit.delete(row)
    await db_session_commit.commit()
    import os

    if os.path.exists(disk_path):
        os.remove(disk_path)


@pytest.mark.asyncio
async def test_upload_absent_content_type_400(
    client, db_session_commit, seeded_users, token_factory, cleanup
):
    """Case 6: multipart part with NO content-type header → 400 (explicit rejection).

    httpx's files= API always guesses a type, so build the multipart body by hand.
    """
    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری بی‌نوع ", uuid_mod.uuid4().hex[:8]
    )
    # purge endpoint needs ADMIN; upload only needs a live user — manager suffices
    admin = await _seed_admin(db_session_commit, cleanup, uuid_mod.uuid4().hex[:8])
    headers = _admin_token(token_factory, admin)

    boundary = "testbound016"
    body = (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="entity_type"\r\n\r\n'
        "customer\r\n"
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="entity_id"\r\n\r\n'
        f"{cust.id}\r\n"
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="file"; filename="t.bin"\r\n'
        "\r\n"
        "xy\r\n"
        f"--{boundary}--\r\n"
    ).encode()
    res = await client.post(
        "/api/v1/attachments/upload",
        headers={**headers, "Content-Type": f"multipart/form-data; boundary={boundary}"},
        content=body,
    )
    assert res.status_code == 400
    assert "نوع فایل ارسال نشده" in res.json()["detail"]


def _raw_text_upload_body(boundary: str, cust_id, payload: bytes) -> bytes:
    """Plan 025: hand-built multipart forcing Content-Type: text/plain on the part."""
    return (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="entity_type"\r\n\r\n'
        "customer\r\n"
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="entity_id"\r\n\r\n'
        f"{cust_id}\r\n"
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="file"; filename="t.txt"\r\n'
        "Content-Type: text/plain\r\n"
        "\r\n"
    ).encode() + payload + f"\r\n--{boundary}--\r\n".encode()


async def _post_raw_text(client, headers, cust, payload):
    boundary = "testbound025"
    return await client.post(
        "/api/v1/attachments/upload",
        headers={**headers, "Content-Type": f"multipart/form-data; boundary={boundary}"},
        content=_raw_text_upload_body(boundary, cust.id, payload),
    )


@pytest.mark.asyncio
async def test_text_plain_with_png_signature_rejected(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Plan 025 case 1: PNG bytes declared text/plain → 415 signature message."""
    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری متن-جعل تصویر ", uuid_mod.uuid4().hex[:8]
    )
    res = await _post_raw_text(client, manager_headers, cust, PNG_MAGIC + b"0" * 100)
    assert res.status_code == 415
    assert "باینری" in res.json()["detail"]


@pytest.mark.asyncio
async def test_text_plain_with_shebang_rejected(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Plan 025 case 2: shebang script declared text/plain → 415."""
    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری متن-اسکریپت ", uuid_mod.uuid4().hex[:8]
    )
    res = await _post_raw_text(client, manager_headers, cust, b"#!/bin/sh\nrm -rf /\n")
    assert res.status_code == 415
    assert "باینری" in res.json()["detail"]


@pytest.mark.asyncio
async def test_legit_text_with_bom_accepted(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Plan 025 case 3: UTF-8 BOM + Persian text declared text/plain → accepted."""
    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری متن bom ", uuid_mod.uuid4().hex[:8]
    )
    payload = b"\xef\xbb\xbf" + "این یک متن فارسی سالم است.\n".encode("utf-8")
    res = await _post_raw_text(client, manager_headers, cust, payload)
    assert res.status_code == 200, res.text
    # cleanup row + file (case-5 convention — accepted uploads create real rows)
    att_id = uuid_mod.UUID(res.json()["attachment_id"])
    from sqlalchemy import select

    from app.models.attachment import Attachment

    row = (
        await db_session_commit.execute(select(Attachment).where(Attachment.id == att_id))
    ).scalar_one()
    disk_path = row.file_path
    await db_session_commit.delete(row)
    await db_session_commit.commit()
    import os

    if os.path.exists(disk_path):
        os.remove(disk_path)


@pytest.mark.asyncio
async def test_legit_text_accepted(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Plan 025 case 4: ordinary text declared text/plain → accepted (over-blocking guard)."""
    cust = await _seed_customer(
        db_session_commit, cleanup, seeded_users, "مشتری متن سالم ", uuid_mod.uuid4().hex[:8]
    )
    res = await _post_raw_text(client, manager_headers, cust, "یادداشت ساده مشتری.\n".encode("utf-8"))
    assert res.status_code == 200, res.text
    # cleanup row + file (case-5 convention — accepted uploads create real rows)
    att_id = uuid_mod.UUID(res.json()["attachment_id"])
    from sqlalchemy import select

    from app.models.attachment import Attachment

    row = (
        await db_session_commit.execute(select(Attachment).where(Attachment.id == att_id))
    ).scalar_one()
    disk_path = row.file_path
    await db_session_commit.delete(row)
    await db_session_commit.commit()
    import os

    if os.path.exists(disk_path):
        os.remove(disk_path)
