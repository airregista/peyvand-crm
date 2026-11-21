# Data Model & Schema Definitions: 005-remediate-review-findings

**Feature**: `005-remediate-review-findings`
**Status**: Ready
**Date**: 2026-11-20

---

## 1. Import Constraints & Limits (`backend/app/core/config.py`)

```python
MAX_IMPORT_BYTES: int = 5 * 1024 * 1024 # 5 MB
MAX_UPLOAD_SIZE_BYTES: int = 10 * 1024 * 1024 # 10 MB for general attachments
IMPORT_STREAM_CHUNK_SIZE: int = 65536 # 64 KB
ALLOWED_ATTACHMENT_MIME_TYPES: set = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/csv",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}
```

---

## 2. Customer Import Row Model (`backend/app/schemas/customer.py`)

```python
from typing import Optional
from uuid import UUID
from pydantic import BaseModel

class CustomerCsvRow(BaseModel):
    name: str
    phone: str
    email: Optional[str] = None
    company_name: Optional[str] = None
    company_id: Optional[UUID] = None
    address: Optional[str] = None
```
