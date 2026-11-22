# Contract: Admin User Management API (Role, Inactive Toggle & Login Check)

## 1. List All Users for Admin (لیست کامل کاربران سامانه)

- **Endpoint**: `GET /api/v1/auth/users`
- **Auth**: `admin` only (`require_role([UserRole.ADMIN])`).
- **Query Params**:
  - `role` (optional: `admin`, `sales_manager`, `sales_agent`)
  - `is_active` (optional: `true`, `false`)

### Response (`List[UserResponse]`):
```json
[
  {
    "id": "u1a2b3c4-...",
    "phone": "09121234567",
    "full_name": "سارا مدیرسیستم",
    "email": "admin@peyvand.ir",
    "role": "admin",
    "is_active": true
  },
  {
    "id": "u2b3c4d5-...",
    "phone": "09121111111",
    "full_name": "امیرحسین رضایی",
    "email": "agent@peyvand.ir",
    "role": "sales_agent",
    "is_active": false
  }
]
```

---

## 2. Update User Role & Active Status (تغییر نقش و فعال/غیرفعال‌سازی)

- **Endpoint**: `PATCH /api/v1/auth/users/{user_id}`
- **Auth**: `admin` only.
- **Request Payload (`UserUpdateRequest`)**:
```json
{
  "role": "sales_manager",
  "is_active": false
}
```

### Responses:
- **200 OK**:
  ```json
  {
    "id": "u2b3c4d5-...",
    "phone": "09121111111",
    "full_name": "امیرحسین رضایی",
    "email": "agent@peyvand.ir",
    "role": "sales_manager",
    "is_active": false
  }
  ```
- **400 Bad Request** (اگر ادمین بخواهد خودش را غیرفعال کند یا نقشش را تغییر دهد):
  ```json
  {
    "detail": "امکان غیرفعال‌سازی یا تغییر نقش حساب کاربری خودتان وجود ندارد"
  }
  ```
- **404 Not Found**:
  ```json
  {
    "detail": "کاربر مورد نظر یافت نشد."
  }
  ```

---

## 3. Inactive User Login Block (گارد مسدودسازی ورود کاربر غیرفعال)

- **Endpoint**: `POST /api/v1/auth/otp/verify`
- **Behavior**:
  - اگر کاربر یافت شود و `user.is_active == False`:
    - **403 Forbidden**:
      ```json
      {
        "detail": "حساب کاربری شما غیرفعال یا در انتظار تایید مدیر سیستم است."
      }
      ```
  - هیچ کوکی یا توکن احراز هویتی صادر نمی‌شود.
