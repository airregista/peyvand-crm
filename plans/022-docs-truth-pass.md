# Plan 022: Documentation truth pass — PLAN.md status, 00-STATE decisions, dead .env keys follow-up, design stubs

> **Executor instructions**: Follow this plan step by step. Run every verification command and confirm the expected result before moving to the next step. If anything in "STOP conditions" occurs, stop and report — do not improvise. When done, update the status row for this plan in `plans/README.md`.
>
> **Drift check (run first)**: This repo is NOT a git repository. Plans were written against the working tree as of 2026-11-19. Re-open the three doc files; confirm excerpts match. On a mismatch, treat it as a STOP condition.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW (docs only — but these docs DRIVE agents: AGENTS.md points every session at PLAN.md, so stale instructions actively misdirect work)
- **Depends on**: none (values reflect the repo as it is today)
- **Category**: docs
- **Planned at**: no-git working tree, 2026-11-19

## Why this matters

The repo's own navigation docs are two phases behind reality and list as "open decisions" what the code has long settled. `AGENTS.md` directs every agent to PLAN.md as the master plan — an agent following it today would resume Phase A REA analysis (finished days ago) and start Phase B design (already shipped as spec 002). `docs/00-STATE.md`'s header orders agents to read it first, yet its "open questions" section asks which queue/ORM/SMS/LLM to choose — arq, SQLAlchemy 2, mock-sandbox, and mock-agent are all embodied in code. Stale-wrong beats stale-missing here.

## Current state

- `PLAN.md:7` — header status: "✅ تأیید شد — اجرا آغاز شد (فاز A در آستانه شروع)". `PLAN.md:193-195` — step 7 says "فعلی: A.5 — تکمیل didar-data-model.md"; steps 8-9 (فاز B, فاز C) unchecked `[ ]`.
- `docs/00-STATE.md:6,13` — says Phase C (spec 002) "✅ کامل شد"; specs 001/002/003 task lists are ~100% `[X]` (verified at audit: 64/64, 36/38 (2 format lines), 43/43).
- `docs/00-STATE.md:61-65` — open questions: queue (RQ/Celery/arq?), ORM?, SMS provider?, LLM? — code answers: arq (`docker-compose.yml` worker runs arq), SQLAlchemy 2 + Alembic (`requirements.txt:5-6`), SMS mock sandbox (`otp_service.py:45-46`), LLM mock (`ai/agent.py` keyword matcher).
- `docs/03-design/README.md:3-4` — promises 6 design docs (`database-schema.md | api-design.md | frontend-architecture.md | auth-rbac.md | queue-jobs.md | ai-features.md`) "پر می‌شود در فاز B" — directory contains only the README; Phase B output was re-homed to `specs/002.../` per `00-STATE.md:12`.
- UI false claim: `frontend/src/components/assistant/ai-assistant-drawer.tsx:121` labels the assistant "LangGraph + Generative UI" (plan 020 fixes the label — this plan notes it, doesn't duplicate).
- `docs/00-STATE.md` also records useful decisions worth preserving (D4: CDP-network capture over pcap; D10: conda env as canonical Python).

## Commands you will need

| Purpose | Command | Expected |
|---|---|---|
| Verify task counts | count `[X]` vs total in the three specs' tasks.md | matches the claims you write |
| Verify compose worker | read `docker-compose.yml` worker command | arq |
| Verify requirements | read `backend/requirements.txt` | sqlalchemy+alembic, no LLM lib |

## Scope

**In scope** (exactly these files):
- `PLAN.md` — header status + phase checklist (`§۶` region around lines 190-200)
- `docs/00-STATE.md` — open-decisions section (~:61-65) + a short "Decisions log" addendum
- `docs/03-design/README.md` — replace unfulfilled promise with pointers
- `plans/README.md` — this index file (created alongside plans)

**Out of scope** (do NOT touch):
- `specs/**` content (spec-kit artifacts are workflow-owned; their internal consistency was verified in the 003 converge)
- `AGENTS.md` (plan 001 appends the gates section; no changes needed here)
- Any source code
- `docs/02-didar-analysis/**` (analysis archive — historical, leave as-is)

## Git workflow

No git repo. If git exists: branch `advisor/022-docs-truth`, one commit: `docs: sync PLAN.md/00-STATE/design stubs with shipped reality`.

## Steps

### Step 1: PLAN.md status truth

1. Line 7 header: change the status phrase to reflect reality: "وضعیت: فازهای A-C کامل شده‌اند؛ سه فیچر spec-kit تحویل شده (001/002/003 — ۰۰۳ شامل رفع کامل یافته‌های ارزیابی). کار جاری: بهبودها در plans/README.md".
2. The `§۶` checklist (~:193-195): mark steps 7/8/9 as complete `[x]` with one-line completion notes (e.g. "A.5 — didar-data-model.md تکمیل شد"; "فاز B — به‌صورت spec 002 تحویل شد (specs/002-system-hardening-and-completion)"; "فاز C — تکمیل + سخت‌سازی (spec 003)").
3. Do NOT rewrite history — keep the original plan text; only the status markers and current-step line change. Point "current step" at `plans/README.md`.

**Verify**: read PLAN.md header + §۶ — status truthful; no other sections altered.

### Step 2: 00-STATE.md open decisions → decided

Replace the four open questions (~:61-65) with a "Decisions (resolved)" block:

```markdown
### تصمیم‌های نهایی‌شده (سابق: open questions)
- صف: **arq** — async-native روی همان Redis موجود (OTP)؛ بدون بروکر اضافی. شواهد: docker-compose worker، requirements.txt:9.
- ORM: **SQLAlchemy 2 async + Alembic**. شواهد: requirements.txt:5-6، alembic/versions.
- پیامک: **mock sandbox در حال حاضر** (کلیدهای کاوه‌نگار/SMS.ir در config تعریف شده‌اند ولی خوانده نمی‌شوند) — اتصال gateway واقعی: plans/012.
- LLM: **mock keyword-matcher** — کلیدهای Gemini/OpenAI تعریفشده و بلااستفاده؛ اتصال LLM واقعی: plans/020.
```

(Adjust wording/location to the file's actual structure — preserve its section ordering; keep the valuable D-decisions list untouched.)

**Verify**: no "open questions" section remains for these four; the D4/D10 decisions survive.

### Step 3: docs/03-design pointer stubs

Replace the unfulfilled promise with a redirect block:

```markdown
# طراحی (Design)

اسناد طراحی فاز B در قالب spec-kit تحویل شدند:

| موضوع | سند واقعی |
|---|---|
| اسکیمای دیتابیس | specs/002-system-hardening-and-completion/data-model.md + backend/alembic/versions |
| طراحی API | specs/003-audit-fixes-and-hardening/contracts/api-spec.md |
| معماری فرانت | specs/001-crm-core/plan.md (بخش فرانت) + frontend/src/lib/api.ts |
| احراز هویت/RBAC | specs/002.../data-model.md §1.1 + backend/app/api/deps.py |
| صف و jobها | specs/002.../plan.md (ARQ) + backend/app/workers |
| قابلیت‌های AI | docs/01-requirements/proposed-features.md + backend/app/ai/ |

(اسناد اختصاصی این پوشه حذف شدند تا دو منبع حقیقت نداشته باشیم.)
```

(Verify each pointer target exists before writing it — `ls` the paths; if a target differs, point at what actually exists.)

**Verify**: every path in the table exists.

### Step 4: plans/README.md index — VERIFY ONLY

The index file `plans/README.md` was created by the advisor alongside all 22 plans (it already contains the execution table, dependency notes, and rejected-findings list). Your job here: **verify and correct it**, do not rewrite it.

1. Read `plans/README.md` and cross-check every row against the corresponding plan file's own `## Status` block (Priority/Effort/Depends on must match). Fix any mismatch.
2. Confirm the "Findings considered and rejected" section still matches the vetting decisions listed there.
3. Do NOT regenerate the table from scratch — edit rows only where they disagree with the plan files.

**Verify**: for a sample of 5 plans (001, 007, 010, 013, 020), the table row's Priority/Effort/Depends-on match the plan file's Status block.

## Test plan

Docs-only: verification is factual accuracy — every claim you write must be checkable (the Commands column above lists the checks). No code tests.

## Done criteria

- [ ] PLAN.md header + §۶ reflect shipped reality; no other plan text altered
- [ ] 00-STATE.md open questions resolved with evidence pointers
- [ ] docs/03-design README points at existing artifacts (all paths verified)
- [ ] plans/README.md verified against plan Status blocks (mismatches corrected)
- [ ] `plans/README.md` row for 022 updated

## STOP conditions

- `docs/00-STATE.md` structure differs materially (sections moved/renamed) — adapt placement; report if the D-decisions list can't be preserved.
- Any pointer target missing (e.g. specs/002 data-model.md gone) — point at what exists; report the gap.
- Spec task counts no longer ~100% (someone is mid-work) — reflect the CURRENT truth in your counts; report what you found.

## Maintenance notes

- 00-STATE.md is the agents' entry doc: keep it the FIRST thing updated whenever status changes (add this rule to the file header if not present).
- The rejected-findings list prevents re-auditing — extend it whenever a vetting decision kills a candidate finding.
- PLAN.md remains the project charter (phases A-C); the plans/ index is the improvement backlog — they now reference each other cleanly.
