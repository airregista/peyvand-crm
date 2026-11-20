# Plan 025: Upload sniffing hardening (close the text/plain softening gap)

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: Plans were written against the working tree of 2026-11-20. Re-open the files below and confirm excerpts still match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3 (closes known-gap #3 — small real-world risk, cheap hardening)
- **Effort**: S
- **Risk**: LOW (one allowlist entry + a few tests; behavior strictly narrows)
- **Depends on**: plan 016 (landed — `_sniff_content_type()` + MAGIC_CHECKS + streaming cap exist)
- **Category**: security
- **Planned at**: git working tree, 2026-11-20

## Why this matters

Plan 016's content sniffer verifies magic bytes for known families (PNG/JPEG/GIF/PDF/zip→OOXML) and rejects unknown binaries — but anything declaring `text/plain` passes on the honor system. Plan 016's own report flagged it: "a text file mislabeled as text/plain passes — inherent to the softened design; sniffing can't do better without heuristics." This plan closes that hole with cheap, deterministic checks that need no heuristics: reject the dangerous binary signatures even inside "text" declarations, and cap text-file size tighter.

## Current state

- `backend/app/api/attachments.py`:
  - `_sniff_content_type()` — plan 016's magic-byte checker: MAGIC_CHECKS dict (PNG/JPEG/GIF/PDF/PK-zip prefixes); declared `text/plain` short-circuits as allowed (the softening).
  - Streaming loop with `MAX_UPLOAD_SIZE_BYTES` cap (plan 016/021 wiring) — 413 on first over-cap chunk.
  - `ALLOWED_MIME_PREFIXES` allowlist — includes `text/plain`.
  - Absent content-type → 400 (plan 016).
- `backend/tests/test_purge_and_uploads.py` — 6 cases incl. `test_upload_type_spoof_rejected` (declared PNG, actual GIF bytes rejected).
- Real-world usage: attachments are customer documents; a .txt mislabeled binary is the remaining vector.

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Targeted tests | `cd backend; $env:PYTHONIOENCODING="utf-8"; & "C:\Users\user\miniconda3\envs\ai_bootcamp\python.exe" -m pytest tests/test_purge_and_uploads.py -q` | all pass incl. new |
| Full suite | same, no file filter | all pass (120+ plan-024 additions) |

## Scope

**In scope**:
- `backend/app/api/attachments.py` — binary-signature rejection inside text declarations + optional text-size subcap
- `backend/tests/test_purge_and_uploads.py` — new cases
- `plans/README.md` row 025

**Out of scope** (do NOT touch):
- The streaming cap machinery itself (plan 016, working)
- OOXML/zip deep inspection (plan 016's noted limitation — nested-zip validation is a separate, larger decision; do not attempt here)
- Frontend upload UX

## Git workflow

Git exists. One commit at the end: `security: reject binary signatures in text/plain uploads`.

## Steps

### Step 1: Signature rejection for text declarations

In the sniffer (or right before it — match the file's structure):

1. Keep the existing magic-check flow. Add: when declared type is `text/plain`, scan the first 4KB of the streamed content for ANY known binary signature — reuse MAGIC_CHECKS prefixes, plus the common executable/script markers worth blocking regardless of declaration:
   - `MZ` (PE/EXE), `\x7fELF`, `#!` shebang lines (`#!/bin/`, `#!/usr/bin/`, `#!/usr/bin/env `), `<?php`, `<script` (first tag sniff is enough as a tripwire).
2. If any signature matches → 415 with a Persian message (match plan 016's error style: actionable, names the detected content class, e.g. «محتوای فایل باینری است و به‌عنوان متن ساده پذیرفته نمی‌شود»).

Rationale for including shebang/php/script markers: a "text" file that executes when a naive handler opens it is exactly the cross-site risk the sniffing exists to stop; a legitimate customer .txt will never start with these.

3. UTF-16/BOM nuance: a real user text file may start with BOM (`\xef\xbb\xbf`, `\xff\xfe`) — BOMs are NOT binary signatures; strip BOM before the scan so legit text isn't rejected.

**Verify**: `python -c` snippet (or the new tests) — a PNG renamed .txt declared text/plain → 415; a shebang file declared text/plain → 415; normal Persian/English text → accepted; BOM'd UTF-8 text → accepted.

### Step 2: Tests

Append to `test_purge_and_uploads.py` (mirror plan 016's raw-multipart case-6 style for exact content control):

1. `test_text_plain_with_png_signature_rejected` — bytes = PNG magic + padding, declared text/plain → 415
2. `test_text_plain_with_shebang_rejected` — `#!/bin/sh\n...`, declared text/plain → 415
3. `test_legit_text_with_bom_accepted` — BOM + Persian text, declared text/plain → 200
4. `test_legit_text_accepted` — plain text → 200 (guards against over-blocking)

**Verify**: targeted file green; full suite green.

### Step 3: Tracker + commit

1. `plans/README.md` row 025 → DONE (add row to the table + wave 5 line).
2. Commit: `security: reject binary signatures in text/plain uploads`.

## Test plan

The 4 new cases ARE the test plan; suite-wide green proves no regression to plan 016's cases (especially `test_upload_valid_png_accepted` — PNG declared PNG still passes).

## Done criteria

- [ ] Binary signatures (image/executable/script markers) rejected when declared text/plain → 415 with Persian message
- [ ] BOM'd legitimate text accepted (no false positives)
- [ ] 4 new tests pass; full backend suite green
- [ ] `plans/README.md` row 025 DONE; one commit

## STOP conditions

- The streaming loop buffers content in a way that makes the 4KB pre-scan awkward without changing plan 016's cap semantics — report the structure; do not refactor the streaming machinery for this.
- Any existing legitimate attachment type in the dev DB gets rejected by the new rules (check first with a quick query over stored attachments' declared types) — report before narrowing further.
- Detected overlap with a concurrent change to attachments.py — STOP and coordinate.

## Maintenance notes

- The signature list is deliberately short (deterministic, zero false-positive risk). Extending it to full content classification = a new plan, not this one.
- After this plan, ALL THREE known-gaps from the 004 remediation are closed — the docs truth note (00-STATE / known-gaps block) should be updated in the same commit to remove the text/plain entry. If plan 023/024 landed first, their entries are already gone.
