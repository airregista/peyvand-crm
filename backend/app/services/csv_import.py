"""Shared CSV import pipeline for customers & leads (audit TECH-01, plan 014).

One implementation of: encoding fallback → header synonyms → row validation with
in-batch phone dedup → existing-phone filter → bulk flush → IntegrityError 409 →
post-commit reconcile. Entity differences come in via ImportSpec.
FR-007a + SC-002 semantics (Skip & Report, single bulk flush) are load-bearing:
per-row savepoints measured 6.1s/1000 rows — never reintroduce them.
"""
import csv
import io
import uuid
from typing import Any, Optional

from fastapi import HTTPException, Response
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.utils.normalize import normalize_phone

MAX_IMPORT_BYTES = 5 * 1024 * 1024  # 5MB CSV cap (audit SEC-07)


def ensure_company_id_uuid(val: Any) -> Optional[uuid.UUID]:
    """Ensure company_id is a valid UUID or None (Task 3)."""
    if not val:
        return None
    if isinstance(val, uuid.UUID):
        return val
    try:
        return uuid.UUID(str(val).strip())
    except (ValueError, TypeError, AttributeError):
        return None


class ImportSpec:
    """Entity-specific behavior for run_csv_import (functions + dicts, no ABCs)."""

    def __init__(
        self,
        name_column: str,                # "name" / "full_name" — required header key
        header_synonyms: dict,           # column_key -> [synonym, ...]
        required_error: str,             # 400 detail when a required column is missing
        build_row: callable,             # (base_row, raw_row, header_map) -> dict | None (None = error row already appended)
        dedup_query: callable,           # async (db, phones) -> existing-phone set(s), passed back to finalize verbatim
        finalize: callable,              # async (db, valid_rows, existing, current_user, errors) -> {"imported": n, "skipped": m, "attempted": [(row, phone), ...]}
        reconcile_query: callable,       # async (db, phones) -> set of phones that landed
        reconcile_reason: str,           # skip reason for post-commit race losers
    ):
        self.name_column = name_column
        self.header_synonyms = header_synonyms
        self.required_error = required_error
        self.build_row = build_row
        self.dedup_query = dedup_query
        self.finalize = finalize
        self.reconcile_query = reconcile_query
        self.reconcile_reason = reconcile_reason


def round_robin_iter(agent_ids, counts):
    """In-memory round-robin: yield the least-loaded agent per call, bumping its
    count (audit CORRECTNESS-12 — per-row assignment during bulk import)."""
    load = dict(counts)
    while True:
        nxt = min(agent_ids, key=lambda a: load.get(a, 0))
        load[nxt] = load.get(nxt, 0) + 1
        yield nxt


async def run_csv_import(file_bytes: bytes, db: AsyncSession, spec: ImportSpec, current_user) -> dict:
    if len(file_bytes) > MAX_IMPORT_BYTES:
        raise HTTPException(
            status_code=413,
            detail="حجم فایل CSV بیش از حد مجاز (۵ مگابایت) است.",
        )
    decoded = None
    for encoding in ("utf-8-sig", "utf-8", "cp1256"):
        try:
            decoded = file_bytes.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    if decoded is None:
        raise HTTPException(
            status_code=400,
            detail="فایل CSV قابل رمزگشایی نیست. فرمت‌های مجاز: UTF-8 یا Windows-1256.",
        )

    reader = csv.reader(io.StringIO(decoded))
    rows = list(reader)
    if not rows:
        raise HTTPException(status_code=400, detail="فایل CSV ارسالی خالی است.")

    raw_headers = [h.strip().lower() for h in rows[0]]
    header_map = {}
    for idx, h in enumerate(raw_headers):
        for key, synonyms in spec.header_synonyms.items():
            if h in synonyms:
                header_map[key] = idx
                break

    if spec.name_column not in header_map or "phone" not in header_map:
        raise HTTPException(status_code=400, detail=spec.required_error)

    skipped_count = 0
    errors = []
    seen_in_batch = set()

    # First pass: normalize + in-batch dedup; entity completes its row dict
    valid_rows = []
    for row_idx, row in enumerate(rows[1:], start=2):
        if not row or not any(cell.strip() for cell in row if isinstance(cell, str)):
            continue

        name = row[header_map[spec.name_column]].strip() if len(row) > header_map[spec.name_column] else ""
        phone_raw = row[header_map["phone"]].strip() if len(row) > header_map["phone"] else ""

        if not phone_raw or not name:
            errors.append({"row": row_idx, "phone": phone_raw, "reason": "نام یا شماره تماس خالی است."})
            skipped_count += 1
            continue

        phone_clean = normalize_phone(phone_raw)
        if not phone_clean:
            errors.append({"row": row_idx, "phone": phone_raw, "reason": "فرمت شماره تماس نامعتبر است."})
            skipped_count += 1
            continue

        if phone_clean in seen_in_batch:
            errors.append({"row": row_idx, "phone": phone_clean, "reason": "شماره در همین فایل تکرار شده است."})
            skipped_count += 1
            continue
        seen_in_batch.add(phone_clean)

        entity_row = spec.build_row(
            {"row": row_idx, "name": name, "phone": phone_clean}, row, header_map
        )
        if entity_row is None:
            # build_row appends its own error entry and counted its own skip
            continue
        valid_rows.append(entity_row)

    # Single set-based existing-phone lookup (no N+1)
    existing_phones = set()
    if valid_rows:
        existing_phones = await spec.dedup_query(db, [r["phone"] for r in valid_rows])

    # FR-007a + SC-002: bulk insert with ONE flush (no per-row savepoints — a
    # savepoint per row costs a network round-trip each and blows the 1s budget:
    # measured 6.1s for 1000 rows). A concurrent-import unique-index race would
    # abort the whole INSERT, so we reconcile after commit: any attempted phone
    # missing from the DB afterwards is reported as skipped (Skip & Report).
    # finalize reports the (row, phone) pairs it actually tried to INSERT —
    # reconcile must never touch rows finalize already skipped as pre-existing.
    finalize_counters = await spec.finalize(
        db, valid_rows, existing_phones, current_user, errors
    )
    imported_count = finalize_counters["imported"]
    skipped_count += finalize_counters["skipped"]
    attempted_rows = finalize_counters["attempted"]
    extra = finalize_counters.get("extra", {})

    try:
        await db.commit()
    except IntegrityError:
        # extremely wide batch race: report generically, keep Skip & Report semantics
        await db.rollback()
        raise HTTPException(
            status_code=409,
            detail="ورود گروهی به دلیل هم‌زمانی با عملیات دیگری متوقف شد. لطفاً فایل را دوباره بارگذاری کنید؛ ردیف‌های تکراری گزارش خواهند شد.",
        )
    except Exception as exc:
        await db.rollback()
        raise HTTPException(
            status_code=500,
            detail="خطای غیرمنتظره در ثبت نهایی اطلاعات رخ داد. لطفاً مجدداً تلاش کنید.",
        ) from exc

    # reconcile: phones that raced with a concurrent import are reported as skipped
    if attempted_rows:
        landed = await spec.reconcile_query(db, [p for _, p in attempted_rows])
        for row_idx, phone in attempted_rows:
            if phone not in landed:
                errors.append({"row": row_idx, "phone": phone, "reason": spec.reconcile_reason})
                skipped_count += 1
                imported_count -= 1

    return {
        "status": "success",
        "total_rows": len(rows) - 1,
        "imported_count": imported_count,
        "skipped_count": skipped_count,
        "errors": errors,
        **extra,
    }


def write_export_csv(headers: list, rows, filename: str) -> Response:
    """Shared CSV export writer: utf-8-sig BOM + CRLF rows (audit TECH-01 Step 4)."""
    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\r\n")
    writer.writerow(headers)
    writer.writerows(rows)
    return Response(
        content=output.getvalue().encode("utf-8-sig"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
