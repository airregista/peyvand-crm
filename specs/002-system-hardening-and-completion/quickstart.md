# Quickstart Validation Guide: 002-system-hardening-and-completion

**Feature**: `002-system-hardening-and-completion` (سامانه CRM پیوند | Peyvand CRM)  
**Spec**: [`specs/002-system-hardening-and-completion/spec.md`](spec.md)  
**Contracts**: [`specs/002-system-hardening-and-completion/contracts/api-spec.md`](contracts/api-spec.md)  

---

## 1. Prerequisites & Environment Setup

Ensure the local containers and Conda environment are active:
```powershell
# 1. Start PostgreSQL 16 & Redis 7 containers
docker compose up -d

# 2. Verify containers health
docker compose ps

# 3. Activate Conda environment
conda activate ai_bootcamp
```

---

## 2. End-to-End Validation Scenarios

### Scenario 1: Validate Lead & Customer CSV Exports
**Objective**: Confirm that CSV exports for both leads and customers return HTTP 200 without throwing `AttributeError` or relationship lookup crashes.

```powershell
# 1. Request Manager Auth Token
$loginResp = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/auth/otp/verify" -Method POST -ContentType "application/json" -Body '{"phone":"09129876543","code":"12345"}'
$managerToken = $loginResp.access_token

# 2. Test Leads CSV Export
$leadsCsv = Invoke-WebRequest -Uri "http://localhost:8000/api/v1/leads/export" -Headers @{ Authorization = "Bearer $managerToken" }
# Expected: Status Code 200, Content-Type text/csv, headers present
Write-Host "Leads Export Status:" $leadsCsv.StatusCode

# 3. Test Customers CSV Export
$customersCsv = Invoke-WebRequest -Uri "http://localhost:8000/api/v1/customers/export" -Headers @{ Authorization = "Bearer $managerToken" }
# Expected: Status Code 200, Content-Type text/csv, headers present
Write-Host "Customers Export Status:" $customersCsv.StatusCode
```

---

### Scenario 2: Validate Attachment IDOR / BOLA Authorization
**Objective**: Confirm that an unauthorized sales agent cannot download or delete an attachment belonging to another agent.

```powershell
# 1. Login as Sales Agent 1
$agent1Resp = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/auth/otp/verify" -Method POST -ContentType "application/json" -Body '{"phone":"09121111111","code":"12345"}'
$agent1Token = $agent1Resp.access_token

# 2. Login as Sales Agent 2
$agent2Resp = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/auth/otp/verify" -Method POST -ContentType "application/json" -Body '{"phone":"09122222222","code":"12345"}'
$agent2Token = $agent2Resp.access_token

# 3. Agent 1 uploads a file
$uploadResp = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/attachments/upload" -Method POST -Headers @{ Authorization = "Bearer $agent1Token" } -Form @{
    entity_type = "customer"
    entity_id = "00000000-0000-0000-0000-000000000001"
    file = Get-Item -Path "README.md"
}
$attachmentId = $uploadResp.attachment_id

# 4. Agent 2 attempts download (Expect 403 Forbidden)
try {
    Invoke-WebRequest -Uri "http://localhost:8000/api/v1/attachments/$attachmentId/download" -Headers @{ Authorization = "Bearer $agent2Token" }
} catch {
    Write-Host "Agent 2 Download Access Denied as expected: " $_.Exception.Response.StatusCode
}
```

---

### Scenario 3: Validate Company Deletion Safety
**Objective**: Verify that deleting an organization does not cascade delete its associated customers.

```powershell
# 1. Create a company with customer
# 2. Execute DELETE /api/v1/customers/companies/{company_id}
# 3. Query GET /api/v1/customers/{customer_id}
# Expected: Customer record exists, customer.company_id is NULL.
```

---

### Scenario 4: Validate Token Refresh & Route Protection
**Objective**: Verify that an access token can be silently refreshed using `POST /api/v1/auth/refresh`, and unauthenticated requests to `/dashboard` redirect to `/login`.

```powershell
# 1. Execute Refresh Token request
$refreshResp = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/auth/refresh" -Method POST -ContentType "application/json" -Body (@{
    refresh_token = $agent1Resp.refresh_token
} | ConvertTo-Json)

Write-Host "New Access Token Issued:" ($refreshResp.access_token -ne $null)
```

---

### Scenario 5: Automated Test Suite Execution
Run the expanded test suite covering auth, export, IDOR, and performance queries:
```powershell
cd backend
python -m pytest tests/ -v
```
**Expected**: All test suites pass (exit code 0).
