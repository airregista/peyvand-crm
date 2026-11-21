import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user, check_record_access
from app.core.config import settings
from app.core.database import get_db
from app.models.attachment import Attachment, AttachmentEntityType
from app.models.customer import Customer
from app.models.deal import Deal
from app.models.lead import Lead
from app.models.user import User, UserRole
import asyncio

router = APIRouter(prefix="/attachments", tags=["File Attachments"])

settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
MAX_FILE_SIZE = settings.MAX_UPLOAD_SIZE_BYTES  # 10 MB default, configurable via env

ALLOWED_EXTENSIONS = {
    ".png", ".jpg", ".jpeg", ".gif", ".webp",
    ".pdf",
    ".txt", ".csv",
    ".xls", ".xlsx",
    ".doc", ".docx",
    ".ppt", ".pptx",
}

ALLOWED_MIME_PREFIXES = (
    "image/",
    "application/pdf",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.",
    "text/plain",
    "text/csv",
)

# Magic-byte signatures for the sniffable families (audit SEC-08).
# canonical None = zip container (docx/xlsx/pptx) — declared type must be office OOXML.
MAGIC_CHECKS = [
    (b"\x89PNG\r\n\x1a\n", "image/png"),
    (b"\xff\xd8\xff", "image/jpeg"),
    (b"GIF8", "image/gif"),
    (b"%PDF-", "application/pdf"),
    (b"PK\x03\x04", None),
]

OFFICE_OOXML_TYPES = (
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
)


def _sniff_content_type(data: bytes, declared: str) -> bool:
    """Content must match its declared family (audit SEC-08)."""
    # Plan 025: text/plain no longer passes on the honor system — a "text" body
    # carrying a binary/executable signature is a mislabeled binary.
    if declared == "text/plain":
        if _text_carries_binary(data):
            raise HTTPException(
                status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                detail="محتوای فایل باینری یا اجرایی است و به‌عنوان متن ساده پذیرفته نمی‌شود.",
            )
        return True
    for magic, canonical in MAGIC_CHECKS:
        if data.startswith(magic):
            if canonical:
                return declared == canonical
            # zip container: accept declared office OOXML types only
            return declared in OFFICE_OOXML_TYPES
    # Unknown binary without a known signature: reject for safety.
    return False


# Plan 025: executable/binary signatures that must never pass as text/plain —
# MAGIC_CHECKS prefixes plus common executable/script markers.
TEXT_BINARY_SIGNATURES = tuple(magic for magic, _ in MAGIC_CHECKS) + (
    b"MZ",
    b"\x7fELF",
    b"#!/bin/",
    b"#!/usr/bin/",
    b"<?php",
    b"<script",
)


def _text_carries_binary(data: bytes) -> bool:
    """Plan 025: scan the head 4KB of a declared-text body for binary signatures."""
    head = data[:4096]
    # BOMs are encoding markers, not content — strip so legit BOM'd text isn't rejected
    for bom in (b"\xef\xbb\xbf", b"\xff\xfe", b"\xfe\xff"):
        if head.startswith(bom):
            head = head[len(bom):]
            break
    return any(head.startswith(sig) for sig in TEXT_BINARY_SIGNATURES)


async def verify_attachment_access(
    attachment: Attachment, current_user: User, db: AsyncSession
) -> bool:
    user_role_str = (
        current_user.role.value
        if isinstance(current_user.role, UserRole)
        else str(current_user.role)
    )
    # Admin and Sales Manager have global access
    if user_role_str in ["admin", "sales_manager"]:
        return True

    # Check parent entity ownership for sales agent
    # (FR-004a: no uploader bypass — same rule as upload)
    has_parent_access = False
    if attachment.entity_type == AttachmentEntityType.CUSTOMER:
        owner_id = await db.scalar(
            select(Customer.owner_id).where(
                Customer.id == attachment.entity_id, Customer.deleted_at.is_(None)
            )
        )
        if owner_id == current_user.id:
            has_parent_access = True
    elif attachment.entity_type == AttachmentEntityType.DEAL:
        owner_id = await db.scalar(
            select(Deal.owner_id).where(
                Deal.id == attachment.entity_id, Deal.deleted_at.is_(None)
            )
        )
        if owner_id == current_user.id:
            has_parent_access = True
    elif attachment.entity_type == AttachmentEntityType.LEAD:
        assigned_to_id = await db.scalar(
            select(Lead.assigned_to_id).where(
                Lead.id == attachment.entity_id, Lead.deleted_at.is_(None)
            )
        )
        if assigned_to_id == current_user.id:
            has_parent_access = True

    if not has_parent_access:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="دسترسی غیرمجاز: شما مجوز دریافت یا حذف این فایل پیوست را ندارید.",
        )
    return True


async def verify_parent_entity(
    entity_type: AttachmentEntityType, entity_id: uuid.UUID, current_user: User, db: AsyncSession
) -> None:
    """Data-Model §1.3: parent must exist & be active; sales_agent must own it (404/403)."""
    if entity_type == AttachmentEntityType.CUSTOMER:
        owner_id = await db.scalar(
            select(Customer.owner_id).where(Customer.id == entity_id, Customer.deleted_at.is_(None))
        )
    elif entity_type == AttachmentEntityType.DEAL:
        owner_id = await db.scalar(
            select(Deal.owner_id).where(Deal.id == entity_id, Deal.deleted_at.is_(None))
        )
    else:  # LEAD
        owner_id = await db.scalar(
            select(Lead.assigned_to_id).where(Lead.id == entity_id, Lead.deleted_at.is_(None))
        )

    if owner_id is None:
        raise HTTPException(status_code=404, detail="رکورد والد یافت نشد یا حذف شده است.")
    check_record_access(current_user, owner_id)


@router.post("/upload")
async def upload_attachment(
    entity_type: AttachmentEntityType = Form(...),
    entity_id: uuid.UUID = Form(...),
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Parent entity existence + ownership (Data-Model §1.3)
    await verify_parent_entity(entity_type, entity_id, current_user, db)

    # Reject absent content-type explicitly (audit SEC-08 part 1)
    if not file.content_type:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="نوع فایل ارسال نشده است.",
        )

    # Streamed cap: never buffer an unbounded body in RAM (audit SEC-07);
    # the streamed read is authoritative — Content-Length header is not trusted.
    chunks = []
    received = 0
    while chunk := await file.read(64 * 1024):  # 64KB chunks
        received += len(chunk)
        if received > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="حجم فایل بارگذاری شده نمی‌تواند بیشتر از ۱۰ مگابایت باشد.",
            )
        chunks.append(chunk)
    content = b"".join(chunks)

    # Validate file extension and MIME type (Task 2)
    file_ext = Path(file.filename or "").suffix.lower()
    if (
        file_ext not in ALLOWED_EXTENSIONS
        or not any(file.content_type.startswith(prefix) for prefix in ALLOWED_MIME_PREFIXES)
    ):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="فرمت فایل ارسالی مجاز نیست. فرمت‌های مجاز: PDF، تصاویر (PNG, JPG, WebP) و CSV.",
        )

    # Content must match its declared family (audit SEC-08 part 2)
    if not _sniff_content_type(content, file.content_type):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="محتوای فایل با نوع اعلام‌شده مطابقت ندارد.",
        )

    file_uuid = uuid.uuid4()
    # Strip any directory traversal paths + cap stored name length (String(255))
    safe_name = Path(file.filename or "file").name[:255]
    # Date & entity partitioned storage (FR-005): uploads/{entity_type}/{YYYY-MM}/
    partition_dir = settings.UPLOAD_DIR / entity_type.value / datetime.now(timezone.utc).strftime("%Y-%m")
    safe_filename = f"{file_uuid}_{safe_name}"
    disk_path = (partition_dir / safe_filename).resolve()

    # Ensure path stays within UPLOAD_DIR
    if not str(disk_path).startswith(str(settings.UPLOAD_DIR.resolve())):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="نام فایل نامعتبر است.",
        )

    # Non-blocking write (FR-005): filesystem I/O off the event loop
    def _write_to_disk() -> None:
        partition_dir.mkdir(parents=True, exist_ok=True)
        with open(disk_path, "wb") as f:
            f.write(content)

    await asyncio.to_thread(_write_to_disk)

    attachment = Attachment(
        id=file_uuid,
        file_name=safe_name,
        file_path=str(disk_path),
        file_size=len(content),
        mime_type=file.content_type or "application/octet-stream",  # sniff-verified above
        entity_type=entity_type,
        entity_id=entity_id,
        uploaded_by_id=current_user.id,
    )
    db.add(attachment)
    await db.commit()
    await db.refresh(attachment)

    return {
        "status": "success",
        "attachment_id": str(attachment.id),
        "file_name": attachment.file_name,
        "file_size": attachment.file_size,
    }


@router.get("/{attachment_id}/download")
async def download_attachment(
    attachment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(Attachment).where(Attachment.id == attachment_id))
    attachment = res.scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="فایل یافت نشد.")

    # Enforce strict RBAC ownership check
    await verify_attachment_access(attachment, current_user, db)
    # Same parent-entity rules as upload (Contracts §2.2)
    await verify_parent_entity(attachment.entity_type, attachment.entity_id, current_user, db)

    if not os.path.exists(attachment.file_path):
        raise HTTPException(status_code=404, detail="فایل فیزیکی روی دیسک یافت نشد.")

    return FileResponse(
        path=attachment.file_path,
        filename=attachment.file_name,
        media_type=attachment.mime_type,
    )


@router.delete("/{attachment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_attachment(
    attachment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    res = await db.execute(select(Attachment).where(Attachment.id == attachment_id))
    attachment = res.scalar_one_or_none()
    if not attachment:
        raise HTTPException(status_code=404, detail="فایل یافت نشد.")

    # Enforce strict RBAC ownership check
    await verify_attachment_access(attachment, current_user, db)

    if os.path.exists(attachment.file_path):
        try:
            os.remove(attachment.file_path)
        except OSError:
            pass

    await db.delete(attachment)
    await db.commit()
    return None
