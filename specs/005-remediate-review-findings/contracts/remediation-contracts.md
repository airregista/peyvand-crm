# Contract: Remediation Endpoints & Fault Handling

**Spec Reference**: `specs/005-remediate-review-findings/spec.md`

---

## 1. `POST /api/v1/leads` (Lead Creation Fault Isolation)

- If automation handlers throw an unhandled exception:
  - Lead row is committed in DB.
  - Endpoint returns HTTP 201 Created with valid `LeadResponse`.
  - Background error is logged with stack trace.

---

## 2. `POST /api/v1/customers/import` (Bounded Upload & Company Linkage)

- **Streaming validation**:
  - If payload > 5,242,880 bytes: Returns HTTP 413 Payload Too Large:
    ```json
    { "detail": "حجم فایل ارسالی بیش از ۵ مگابایت است. سقف مجاز فایل ۵ مگابایت می‌باشد." }
    ```
- **Company linkage**:
  - Response includes count of new companies created and customers linked.

---

## 3. `POST /api/v1/attachments` (Explicit Format Rejection)

- If file type violates security policy:
  - Returns HTTP 415 Unsupported Media Type:
    ```json
    { "detail": "فرمت فایل ارسالی مجاز نیست. فرمت‌های مجاز: PDF، تصاویر (PNG, JPG, WebP) و CSV." }
    ```
