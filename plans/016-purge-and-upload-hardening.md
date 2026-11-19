# Plan 016: Attachment & trash robustness — purge FK handling, upload size streaming, content sniffing

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open `backend/app/api/trash.py` and `backend/app/api/attachments.py`; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW-MED (purge is error-handling only; sniffing can reject valid files — mitigated by allowlist tests; streaming must accept legit 10MB)
- **Depends on**: none (plan 010's attachment endpoint tests strengthen it)
- **Category**: bug / security
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

Three robustness holes in data-destruction surfaces: (1) "حذف دائمی" (purge) of any customer who owns a deal raises an unhandled FK violation (RESTRICT) → raw 500, record stuck in trash with no explanation; (2) attachment upload buffers the FULL body in RAM before the 10MB check (`await file.read()`), and trusts/`int()`-crashes on the Content-Length header — a trivial memory-exhaustion vector; (3) upload validates only the client-supplied MIME header (skipping validation when absent) and replays it on download — spoofed content served back to managers under a trusted type.

## Current state

- Purge — `backend/app/api/trash.py:114-138`: `purge_trash_item` deletes from trash by entity type; NO IntegrityError handling. FKs: `backend/app/models/deal.py:135-140` `deals.customer_id` `ondelete="RESTRICT"`; `models/customer.py` `owner_id` also RESTRICT.
- Upload — `backend/app/api/attachments.py`:
  - `:114-119` — trusts optional `Content-Length`; `int(content_length)` on garbage → unhandled ValueError → 500.
  - `:124-129` — `content = await file.read()` BEFORE the size check (`MAX_FILE_SIZE = 10*1024*1024` at `:23`).
  - `:132-138` — allowed-type check is `if file.content_type and ...` — absent header skips validation; `:168` persists the client-supplied type; download (`:204-208`) `FileResponse` replays it.
  - `:142` — stored filename keeps all chars except path separators (traversal already stripped — settled, don't re-report).
- Python stdlib has no magic-byte sniffing; adding `python-magic` is a new dependency (avoid — see Step 3 decision).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Backend tests | `cd backend && python -m pytest -q` | all pass |
| New tests | `python -m pytest tests/test_purge_and_uploads.py -q` | pass |

## Scope

**In scope**:
- `backend/app/api/trash.py` — purge IntegrityError → 409; dependent-count pre-check
- `backend/app/api/attachments.py` — streamed size-capped read; safe Content-Length parse; magic-byte sniff for the allowed families; reject absent content-type
- `backend/tests/test_purge_and_uploads.py` (create)

**Out of scope** (do NOT touch):
- Restore-with-phone-conflict policy (plans/015 Maintenance note)
- Download endpoint auth (settled — no bypass by design)
- `FileResponse` headers/CSP (frontend hardening is plan 017's neighborhood)
- Adding python-magic/libmagic (new dep — avoided; see Step 3)

## Git workflow

No git repo. If git exists: branch `advisor/016-purge-and-uploads`, one commit: `fix: purge FK handling 409, streamed upload cap, magic-byte content sniffing`.

## Steps

### Step 1: Purge with dependent-aware 409

In `purge_trash_item` (trash.py:114-138), before deleting a customer, count dependents; after delete, catch IntegrityError for the general case:

```python
    if entity_type == "customer":
        deals_res = await db.execute(
            select(func.count(Deal.id)).where(Deal.customer_id == item_id, Deal.deleted_at.is_(None))
        )
        active_deals = deals_res.scalar() or 0
        if active_deals:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"حذف دائمی ممکن نیست: این مشتری {active_deals} معامله فعال دارد. ابتدا معاملات را حذف یا انتقال دهید.",
            )
```

plus a defensive wrapper around the actual delete:

```python
    try:
        await db.execute(delete(Model).where(Model.id == item_id))
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="حذف دائمی ممکن است: رکوردهای وابسته‌ای وجود دارند که ابتدا باید مدیریت شوند.",
        )
```

(Adapt to the handler's actual delete mechanism — read the existing body first; preserve its RBAC and 404 logic.)

**Verify**: `python -m pytest tests/ -q` → green.

### Step 2: Streamed, capped upload read

In `attachments.py` upload handler:

1. Replace the Content-Length trust block (`:114-119`) with a safe parse (or drop the header check entirely and rely on the streamed cap — SIMPLER and safer; the streamed read is authoritative):

```python
        # Streamed cap: never buffer an unbounded body in RAM (audit SEC-07)
        max_size = MAX_FILE_SIZE  # existing constant at :23
        chunks = []
        received = 0
        while chunk := await file.read(1024 * 1024):  # 1MB chunks
            received += len(chunk)
            if received > max_size:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail="حجم فایل بیش از حد مجاز (۱۰ مگابایت) است.",
                )
            chunks.append(chunk)
        content = b"".join(chunks)
```

(If the existing code needs `content` bytes for hashing/type checks, this drop-in preserves that; if it streams to disk instead, adapt — read the handler first.)

2. Reject absent content-type explicitly (SEC-08 part 1):

```python
        if not file.content_type:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="نوع فایل ارسال نشده است.",
            )
```

**Verify**: pytest green; manual upload of a small file still succeeds.

### Step 3: Magic-byte sniff for allowed families

The allowed set (read `attachments.py:25-31` — audit says images + pdf + office docs). Implement a minimal sniffer WITHOUT new dependencies — check known signatures:

```python
MAGIC_CHECKS = [
    (b"\x89PNG\r\n\x1a\n", "image/png"),
    (b"\xff\xd8\xff", "image/jpeg"),
    (b"GIF8", "image/gif"),
    (b"%PDF-", "application/pdf"),
    (b"PK\x03\x04", None),  # zip container: docx/xlsx/pptx — validate content_type starts with the office types
]


def _sniff_content_type(data: bytes, declared: str) -> bool:
    """Content must match its declared family (audit SEC-08)."""
    for magic, canonical in MAGIC_CHECKS:
        if data.startswith(magic):
            if canonical:
                return declared == canonical
            # zip container: accept declared office/pdf-adjacent types only
            return declared in (
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "application/vnd.openxmlformats-officedocument.presentationml.presentation",
            )
    # Unknown binary or plain text: reject for safety (txt/images without magic are rare in CRM attachments)
    return False
```

Apply after the streamed read:

```python
        if not _sniff_content_type(content, file.content_type):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="محتوای فایل با نوع اعلام‌شده مطابقت ندارد.",
            )
```

Store the DECLARED (now sniff-verified) type as today (`:168`). Design note: this deliberately narrows what was accepted before — text files without magic bytes are now rejected. That is the safe default for a CRM attachment store; widening needs an explicit allowlist decision (Maintenance).

**Verify**: pytest green; manual: PNG upload works, a text file renamed to `.png` is rejected with the Persian message.

### Step 4: Tests

Create `backend/tests/test_purge_and_uploads.py` (DB-marked per plan 010 conventions if available):

1. **Purge blocked**: customer + active deal → DELETE purge endpoint → 409 with the Persian message; customer still in trash.
2. **Purge OK without dependents**: customer with no deals → purge → gone.
3. **Upload oversize streamed**: `io.BytesIO(b"0" * (10*1024*1024 + 1))` as PNG → 413 (fast — the loop rejects at the first over-cap chunk, no full buffering; if the test is still slow, cap the test at max+2MB and note).
4. **Upload type-spoof rejected**: text bytes declared `image/png` → 400 sniff message.
5. **Upload valid PNG accepted**: real PNG magic + declared png → success row.
6. **Content-type absent** → 400.

**Verify**: `python -m pytest tests/test_purge_and_uploads.py -q` → pass; full suite green.

## Test plan

- The 6 cases above; reuse plan 010's client/db fixtures if present, else inline the minimal auth/DB setup used by existing endpoint tests.
- Manual: upload/download round-trip with a real PNG and a real PDF; purge UI flow shows the Persian error (frontend already renders `detail`).

## Done criteria

- [ ] Purge of customer-with-deals returns 409 (Persian), not 500; record stays in trash
- [ ] Upload never buffers > 10MB; oversize → 413 early
- [ ] Content sniffing enforces declared types; absent content-type → 400
- [ ] pytest green; `plans/README.md` row updated

## STOP conditions

- The upload handler already streams (code changed since audit).
- The allowed-type list differs from what the sniffer covers (e.g. plain .txt IS allowed today by design) — then soften Step 3: keep sniffing for the families it knows, allow declared `text/plain` through with a comment, and report the discrepancy.
- The purge handler's delete mechanism is not a plain ORM delete (e.g. raw SQL) — adapt carefully; if it cascades differently, report.

## Maintenance notes

- Sniffer signatures: maintained by hand — new allowed families need a MAGIC_CHECKS entry + test fixture.
- plans/012's gateway work is unrelated but lands nearby in services — no conflict.
- Reviewers: confirm the 409 purge message is actionable for admins (they must manage deals first — is that acceptable UX? note in PR).
