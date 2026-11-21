"""Real attachment endpoints: upload size/type guards, download, delete
(replaces mirror suite test_attachments_security.py, plan 010 Step 6)."""
import io
import os
import uuid as uuid_mod

import pytest

pytestmark = pytest.mark.db


def _png() -> tuple:
    return ("t.png", io.BytesIO(b"\x89PNG\r\n\x1a\n" + b"0" * 100), "image/png")


@pytest.mark.asyncio
async def test_upload_download_delete_roundtrip(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    from sqlalchemy import select

    from app.models.attachment import Attachment
    from app.models.customer import Customer

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری پیوست " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    res = await client.post(
        "/api/v1/attachments/upload",
        headers=manager_headers,
        data={"entity_type": "customer", "entity_id": str(cust.id)},
        files={"file": _png()},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    att_id = uuid_mod.UUID(body["attachment_id"])
    assert body["file_name"] == "t.png"
    assert body["file_size"] > 100

    # row really exists
    row = (
        await db_session_commit.execute(select(Attachment).where(Attachment.id == att_id))
    ).scalar_one()
    disk_path = row.file_path
    assert os.path.exists(disk_path)

    # download returns the same bytes
    dl = await client.get(f"/api/v1/attachments/{att_id}/download", headers=manager_headers)
    assert dl.status_code == 200
    assert dl.content == b"\x89PNG\r\n\x1a\n" + b"0" * 100

    # delete removes row and file
    dele = await client.delete(f"/api/v1/attachments/{att_id}", headers=manager_headers)
    assert dele.status_code == 204
    assert os.path.exists(disk_path) is False


@pytest.mark.asyncio
async def test_upload_content_type_none_pinned(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Pinned CURRENT behavior: httpx sends no explicit type → multipart defaults to
    application/octet-stream, which the allowlist rejects → 415 with allowed-formats
    message (spec 005 FR-007; audit SEC-08)."""
    from app.models.customer import Customer

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری پیوست بی‌نوع " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    res = await client.post(
        "/api/v1/attachments/upload",
        headers=manager_headers,
        data={"entity_type": "customer", "entity_id": str(cust.id)},
        files={"file": ("t.bin", io.BytesIO(b"xy"), None)},
    )
    assert res.status_code == 415
    assert "فرمت فایل ارسالی مجاز نیست" in res.json()["detail"]


@pytest.mark.asyncio
async def test_upload_oversize_413(client, db_session_commit, seeded_users, manager_headers, cleanup):
    """>10MB content-length is rejected by the early guard without reading the body."""
    from app.models.customer import Customer

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری پیوست حجیم " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    res = await client.post(
        "/api/v1/attachments/upload",
        headers={**manager_headers, "content-length": str(10 * 1024 * 1024 + 1)},
        data={"entity_type": "customer", "entity_id": str(cust.id)},
        files={"file": ("big.bin", io.BytesIO(b"0" * (10 * 1024 * 1024 + 1)), "application/octet-stream")},
    )
    assert res.status_code == 413


@pytest.mark.asyncio
async def test_download_denied_for_other_agent(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Another agent's parent customer → download is 403 (real verify_attachment_access)."""
    from sqlalchemy import select

    from app.core.security import create_access_token
    from app.models.attachment import Attachment
    from app.models.customer import Customer

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری پیوست دیگر " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    up = await client.post(
        "/api/v1/attachments/upload",
        headers=manager_headers,
        data={"entity_type": "customer", "entity_id": str(cust.id)},
        files={"file": _png()},
    )
    att_id = up.json()["attachment_id"]

    other_agent_token = create_access_token(
        data={"sub": str(seeded_users["agent1"].id), "role": "sales_agent"}
    )
    dl = await client.get(
        f"/api/v1/attachments/{att_id}/download",
        headers={"Authorization": f"Bearer {other_agent_token}"},
    )
    assert dl.status_code == 403

    # cleanup the uploaded attachment row + file
    row = (
        await db_session_commit.execute(
            select(Attachment).where(Attachment.id == uuid_mod.UUID(att_id))
        )
    ).scalar_one()
    disk_path = row.file_path
    await db_session_commit.delete(row)
    await db_session_commit.commit()
    if os.path.exists(disk_path):
        os.remove(disk_path)


@pytest.mark.asyncio
async def test_upload_rejects_disallowed_mime(
    client, db_session_commit, seeded_users, manager_headers, cleanup
):
    """Executable MIME types are rejected (allowlist lives in production attachments.py)."""
    from app.models.customer import Customer

    suffix = uuid_mod.uuid4().hex[:8]
    cust = Customer(
        name="مشتری پیوست اجرایی " + suffix,
        phone="0936" + suffix,
        owner_id=seeded_users["manager"].id,
    )
    db_session_commit.add(cust)
    await db_session_commit.commit()
    await db_session_commit.refresh(cust)
    cleanup(cust)

    res = await client.post(
        "/api/v1/attachments/upload",
        headers=manager_headers,
        data={"entity_type": "customer", "entity_id": str(cust.id)},
        files={"file": ("evil.sh", io.BytesIO(b"#!/bin/sh\n"), "application/x-sh")},
    )
    assert res.status_code == 415
    assert "فرمت فایل ارسالی مجاز نیست" in res.json()["detail"]
