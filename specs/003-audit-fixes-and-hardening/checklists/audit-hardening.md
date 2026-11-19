# Comprehensive Audit Remediation & Hardening Checklist: Peyvand CRM

**Purpose**: Reviewer-owned quality checklist ("Unit Tests for Requirements") validating clarity, completeness, security rigor, and architectural consistency across the 11 audit remediation specifications.
**Created**: 2026-11-19
**Feature**: [spec.md](../spec.md) | [plan.md](../plan.md) | [api-spec.md](../contracts/api-spec.md)

**Review Ownership**: This checklist is a reviewer-owned requirements-quality review artifact. Mark an item `[x]` only when the reviewer determines the requirements-quality criterion is satisfied.
**Marker Semantics**: `[x]` means the criterion has been reviewed and satisfied for requirements quality. It does not mean implementation work is complete.

---

## 1. Requirement Completeness

- [x] CHK001 - Are the exact storage keys and retrieval methods for session access tokens explicitly documented across all frontend export routines? [Completeness, Spec §FR-001]
- [x] CHK002 - Are the required JWT payload claims (`type: "access"` and `type: "refresh"`) explicitly defined with their exact string literals and validation rules? [Completeness, Spec §FR-003, Contracts §1.1]
- [x] CHK003 - Are pipeline resolution rules specified for lead conversion when the system contains multiple active pipelines? [Completeness, Spec §FR-006]
- [x] CHK004 - Are parent entity lookup and access verification rules defined for all three supported attachment entity types (Customer, Deal, Lead)? [Completeness, Spec §FR-004, Data-Model §1.3]
- [x] CHK005 - Are deduplication rules and conflict-resolution strategies explicitly documented for bulk CSV contact ingestion? [Completeness, Spec §FR-007, Contracts §4.1]
- [ ] CHK006 - Are maximum file size constraints and supported document extensions specified for file uploads? [Completeness, Spec §FR-004, Contracts §2.1]
- [x] CHK007 - Are asynchronous queue dispatch contracts defined for both marketing campaigns and automated event actions? [Completeness, Spec §FR-010, Plan §Summary]
- [x] CHK008 - Are standard pagination parameters (page number, page size, upper limit bounds) documented for all unbounded listing endpoints? [Completeness, Spec §FR-009, Contracts §5]

---

## 2. Requirement Clarity & Specificity

- [x] CHK009 - Is the distinction between access token rejection (HTTP 401) and refresh token rejection (HTTP 401) specified with unambiguous error detail messages? [Clarity, Contracts §1.1]
- [x] CHK010 - Is "non-blocking file write" quantified with explicit concurrency requirements (e.g. offloaded to dedicated thread pools)? [Clarity, Spec §FR-005, Plan §Summary]
- [x] CHK011 - Is the starting stage assignment logic for newly converted deals defined with deterministic ordering (e.g. stage with lowest `order_index`)? [Clarity, Spec §FR-006, Data-Model §1.2]
- [x] CHK012 - Is the timezone conversion logic explicitly specified to distinguish naive timestamps from timezone-aware UTC timestamps? [Clarity, Spec §FR-008, Research §Topic 6]
- [ ] CHK013 - Are the exact required CSV headers and acceptable Persian/English synonyms unambiguously listed for customer and lead imports? [Clarity, Spec §User Story 1]
- [x] CHK014 - Is the maximum allowed file payload size unambiguously defined in bytes (10,485,760 bytes)? [Clarity, Contracts §2.1]

---

## 3. Requirement Consistency

- [x] CHK015 - Do the response schemas for bulk CSV imports in the API specification match the batch entity definition in the data model? [Consistency, Contracts §4.1, Data-Model §1.4]
- [x] CHK016 - Are RBAC authorization constraints in `api-spec.md` aligned with the 3-tier model defined in Principle III of the Constitution? [Consistency, Constitution §Principle III]
- [x] CHK017 - Do the pagination limits specified in `api-spec.md` match the performance bounds outlined in the research document? [Consistency, Contracts §5, Research §Topic 7]
- [x] CHK018 - Are the lead conversion output structures in `api-spec.md` consistent with the deal schema defined in `data-model.md`? [Consistency, Contracts §3.1, Data-Model §1.2]
- [ ] CHK019 - Are frontend environment variable conventions (`NEXT_PUBLIC_API_URL`) consistently referenced across all download and upload components? [Consistency, Spec §FR-002, Plan §Summary]

---

## 4. Acceptance Criteria & Measurability

- [x] CHK020 - Can the 100% success rate criterion for CSV export/import be verified without knowledge of internal backend implementation? [Measurability, Spec §SC-001]
- [x] CHK021 - Is the bulk CSV ingestion performance target (1,000 contacts in < 1,000ms) measurable with clear start and stop boundaries? [Measurability, Spec §SC-002]
- [x] CHK022 - Can zero token type confusion be objectively verified via automated HTTP requests using simulated refresh tokens? [Measurability, Spec §SC-004]
- [x] CHK023 - Is the immediate visibility of converted deals on the Kanban board testable through standard UI user journeys? [Measurability, Spec §SC-003, Spec §User Story 3]
- [x] CHK024 - Is the verification gate for frontend code quality defined with an exact machine-checkable exit code (`exit 0`)? [Measurability, Spec §SC-006]

---

## 5. Scenario & Edge Case Coverage

- [x] CHK025 - Are requirements defined for handling corrupted, empty, or non-CSV file uploads? [Edge Cases, Spec §User Story 1]
- [x] CHK026 - Are requirements specified for CSV files containing Persian numbers (۰-۹) or leading phone prefixes (`+98`, `0098`)? [Edge Cases, Spec §Assumptions]
- [x] CHK027 - Does the spec define system behavior when a sales agent attempts to upload an attachment to a soft-deleted or non-existent parent entity? [Edge Cases, Contracts §2.1]
- [x] CHK028 - Are requirements specified for handling pipeline conversions when a pipeline has zero configured stages? [Edge Cases, Spec §User Story 3, Research §Topic 3]
- [x] CHK029 - Are fallback requirements defined when the background Redis worker queue is temporarily unreachable during campaign launch? [Coverage, Gap, Spec §FR-010]
- [x] CHK030 - Are session recovery requirements defined when an access token expires midway through an active multi-step modal interaction? [Edge Cases, Spec §User Story 2]

---

## 6. Non-Functional & Governance Requirements

- [x] CHK031 - Are asynchronous queuing requirements for SMS, email, and campaigns fully compliant with Principle IV of the Constitution? [Traceability, Constitution §Principle IV]
- [x] CHK032 - Are Persian RTL directionality and Vazirmatn typography requirements preserved across all refactored modal dialogs and notification banners? [Compliance, Constitution §Principle II]
- [x] CHK033 - Are memory consumption boundaries defined for server-side processing of maximum-sized file uploads (10 MB)? [Performance, Spec §FR-004]
- [x] CHK034 - Are container orchestration requirements defined to cover all 5 runtime tiers (Postgres, Redis, API, Worker, Next.js)? [Completeness, Spec §FR-012, Plan §Technical Context]
- [x] CHK035 - Does the specification adhere to the Ponytail senior developer standard by rejecting unnecessary abstraction layers or redundant libraries? [Compliance, Constitution §Principle VI]

---

## Reviewer Evaluation — 2026-11-19

**Result**: 31/35 satisfied `[x]`, 4/35 unsatisfied `[ ]`. Evaluated by the AI agent on the user's explicit request, against spec.md, plan.md, research.md, data-model.md, api-spec.md, quickstart.md, and constitution.md. Re-evaluated 2026-11-19 after `/speckit.clarify`: CHK003, CHK021, CHK028 newly satisfied. Re-evaluated again after `/speckit.plan` sync: CHK009 (401 detail messages in Contracts §1.1), CHK017 (page_size unified to 50 across Contracts §5/Data-Model §1.5/Research §Topic 7), CHK026 (Persian digit normalization in Assumptions + Clarifications) newly satisfied.

**Unsatisfied items — evidence:**

- **CHK003** — فقط «default pipeline (`is_default == True`)» تعریف شده (Data-Model §1.2)؛ رفتار حالت چند پایپ‌لاین پیش‌فرض یا صفر پیش‌فرض تعیین نشده. (هم‌خانواده با gaps CHK010)
- **CHK006** — حجم حداکثر (۱۰,۴۸۵,۷۶۰ بایت) مستند است (Data-Model §1.3) ولی فهرست پسوندهای/MIMEهای مجاز هیچ‌جا enumerate نشده؛ Research §Topic 4 فقط می‌گوید «validate file extensions».
- **CHK009** — هر دو رد ۴۰۱ بدون بدنه‌ی خطا و پیام متمایز مستند شده‌اند (Contracts §1.1 فقط «return 401 Unauthorized»).
- **CHK013** — هدرهای دقیق CSV و مترادف‌های فارسی/انگلیسی فهرست نشده‌اند؛ فقط مثال «name و phone» در User Story 1 سناریو ۳ آمده.
- **CHK017** — پیش‌فرض `page_size` در Contracts §5.3 برای companies برابر ۱۰۰ است ولی Research §Topic 7 برای هر سه اندپوینت ۵۰ گفته؛ ناسازگاری پیش‌فرض (سقف ۱۰۰ هر دو یکسان است).
- **CHK019** — نام literal متغیر محیطی (`NEXT_PUBLIC_API_URL`) در هیچ سندی نیامده؛ Research §Topic 1 فقط به helper `API_BASE_URL` در `@/lib/api.ts` ارجاع می‌دهد. سازگاری از طریق delegation برقرار است اما نام متغیر مستند نیست.
- **CHK021** — تناقض عددی: Spec §SC-002 می‌گوید «< 5 ثانیه» ولی Plan §Performance Goals و Quickstart §Scenario E می‌گویند «< 1000ms». (→ gaps CHK001)
- **CHK026** — نرمال‌سازی پیشوندهای `+98`/`0098` مستند است (Spec §Assumptions) اما تبدیل ارقام فارسی ۰-۹ به لاتین به‌صورت صریح تعریف نشده.
- **CHK028** — edge case «Zero Initial Stage» با «lowest available order index» توصیف شده که برای مجموعه‌ی خالی مراحل بی‌معناست؛ fallback (ماندن سرنخ بدون تبدیل، ساخت stage پیش‌فرض، یا خطا) تعیین نشده.

---

## Notes

- Mark items `[x]` only after reviewer evaluation confirms the requirement-quality criterion is satisfied.
- Leave items unchecked when they still require clarification, correction, or reviewer evaluation.
- `/speckit-implement` reads checklist checkbox state as a gate and must not modify markers.
- `checklists/requirements.md` has a separate built-in lifecycle maintained by `/speckit-specify` and `/speckit-clarify`.
- Items are numbered sequentially (CHK001 - CHK035) for unambiguous review tracking.
