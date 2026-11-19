# Quickstart Guide: سامانه CRM پیوند (Peyvand CRM) Setup & Execution

## 1. Prerequisites
- Docker & Docker Compose
- Python 3.12+ (via Conda environment `ai_bootcamp`)
- Node.js 18+ & pnpm / npm
- Redis & PostgreSQL (via Docker Compose or local service)

---

## 2. Infrastructure Setup (Docker Compose)

Start PostgreSQL 16 and Redis 7 services:

```bash
docker compose up -d postgres redis
```

- PostgreSQL runs on: `localhost:5432` (`db: crm_db`, `user: crm_user`, `pass: crm_pass`)
- Redis runs on: `localhost:6379`
- Persistent volumes mapped in `docker-compose.yml`

---

## 3. Backend Setup (FastAPI & ARQ Queue Worker via Conda `ai_bootcamp`)

### 3.1 Verify Environment & Install Dependencies
The backend uses the dedicated Conda environment **`ai_bootcamp`** (Python 3.12.16 located at `C:\Users\user\miniconda3\envs\ai_bootcamp`):

```bash
cd backend
# Verify uploads directory exists for file attachments (FR-020)
powershell -Command "New-Item -ItemType Directory -Force -Path uploads"

# Install/verify required dependencies
conda run -n ai_bootcamp pip install -r requirements.txt
```

### 3.2 Run Database Migrations & Initial Seed
```bash
conda run -n ai_bootcamp alembic upgrade head
conda run -n ai_bootcamp python -m app.initial_data  # Seeds admin (09121234567), manager, default pipeline, and demo data
```

### 3.3 Start FastAPI Server & Worker
Terminal 1 (FastAPI API):
```bash
conda run -n ai_bootcamp uvicorn app.main:app --reload --port 8000
```
- Interactive API Docs (Swagger UI): `http://localhost:8000/docs`

Terminal 2 (ARQ Background Worker):
```bash
conda run -n ai_bootcamp arq app.workers.worker.WorkerSettings
```

---

## 4. Frontend Setup (Next.js & shadcn/ui)

```bash
cd frontend
npm install
npm run dev
```

App available at: `http://localhost:3000`

---

## 5. Verification & Testing

### 5.1 Test Backend Endpoints & RBAC
```bash
cd backend
conda run -n ai_bootcamp pytest -v
```

### 5.2 Test OTP Flow & Role Matrix
1. Open `http://localhost:3000/login`
2. Enter mobile: `09121234567`
3. In dev mode, check Redis (`redis-cli get otp:09121234567`) or server log for the 5-digit code.
4. Enter code and verify successful login to the Peyvand CRM dashboard.
5. Verify that `sales_agent` cannot view manager analytics (`/reporting`).
