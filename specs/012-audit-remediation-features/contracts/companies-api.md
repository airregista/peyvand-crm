# Contract: Companies API (Full CRUD & Soft Deletion)

## 1. List Companies (لیست شرکت‌ها)

- **Endpoint**: `GET /api/v1/customers/companies/all`
- **Query Params**:
  - `page` (int, default 1)
  - `page_size` (int, default 50)
  - `search` (optional string): جستجو در نام، صنعت، تلفن

### Response (`PaginatedResponse[CompanyResponse]`):
```json
{
  "items": [
    {
      "id": "cp1a2b3c-...",
      "name": "شرکت مهندسی داده‌پردازان",
      "industry": "فناوری اطلاعات",
      "phone": "02188990011",
      "website": "https://datapardazan.ir",
      "address": "تهران، خیابان ولیعصر",
      "owner_id": "u1a2b3c4-...",
      "created_at": "2026-11-20T10:00:00Z"
    }
  ],
  "total": 1,
  "page": 1,
  "page_size": 50,
  "total_pages": 1
}
```

---

## 2. Create Company (ثبت شرکت جدید)

- **Endpoint**: `POST /api/v1/customers/companies`
- **Request Payload (`CompanyCreate`)**:
```json
{
  "name": "شرکت رایانش ابری پایتخت",
  "industry": "خدمات ابری",
  "phone": "02188776655",
  "website": "https://rayanesh.ir",
  "address": "تهران، پارک فناوری پردیس"
}
```
- **Response**: **201 Created** با ساختار `CompanyResponse`.

---

## 3. Update Company (ویرایش مشخصات شرکت)

- **Endpoint**: `PATCH /api/v1/customers/companies/{company_id}`
- **Auth**: `admin`, `sales_manager`, `sales_agent` (مالک).
- **Request Payload (`CompanyUpdate`)**:
```json
{
  "name": "شرکت بین‌المللی رایانش ابری پایتخت",
  "industry": "زیرساخت ابری و دیتاسنتر"
}
```
- **Response**: **200 OK** با اطلاعات به‌روزرسانی‌شده شرکت.
- **404 Not Found**: اگر شرکت یافت نشود.

---

## 4. Delete Company (حذف نرم شرکت به سطل بازیافت)

- **Endpoint**: `DELETE /api/v1/customers/companies/{company_id}`
- **Auth**: `admin`, `sales_manager`.
- **Responses**:
  - **204 No Content**: حذف موفق و انتقال به سطل بازیافت.
  - **409 Conflict** (در صورت وجود مخاطب متصل):
    ```json
    {
      "detail": "حذف شرکت ممکن نیست: این شرکت دارای ۳ مخاطب فعال است. ابتدا مخاطبین را منتقل یا حذف نمایید."
    }
    ```
  - **404 Not Found**: اگر شرکت یافت نشود.
