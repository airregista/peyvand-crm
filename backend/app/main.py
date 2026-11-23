import logging
import uuid as uuid_mod
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from app.core.config import settings
from app.core.redis import close_redis
from app.core.arq_pool import close_arq_pool
from app.api.auth import router as auth_router
from app.api.customers import router as customers_router
from app.api.leads import router as leads_router
from app.api.deals import router as deals_router
from app.api.activities import router as activities_router
from app.api.notifications import router as notifications_router
from app.api.reporting import router as reporting_router
from app.api.campaigns import router as campaigns_router
from app.api.attachments import router as attachments_router
from app.api.trash import router as trash_router
from app.api.automations import router as automations_router
from app.api.ai_agent import router as ai_router
from app.api.system_settings import router as system_settings_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("peyvand")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    # Fail fast on insecure production configuration (audit SEC-03/04)
    if settings.ENVIRONMENT == "production":
        if settings.SECRET_KEY == "crm-super-secret-dev-key-change-in-production-min-32-chars":
            raise RuntimeError("SECRET_KEY must be set to a real secret in production (default key refused at boot)")
        if len(settings.SECRET_KEY) < 32:
            raise RuntimeError("SECRET_KEY must be at least 32 characters in production")
        if settings.DEV_OTP_BYPASS:
            raise RuntimeError("DEV_OTP_BYPASS must never be enabled in production")
        # plan 024: HttpOnly auth cookies must be Secure in production —
        # an insecure cookie over plain HTTP is a token-leak vector.
        if not settings.COOKIE_SECURE:
            raise RuntimeError("COOKIE_SECURE must be enabled in production")
    logger.info("CRM Backend booting up in [%s] mode...", settings.ENVIRONMENT)
    yield
    # Shutdown
    logger.info("CRM Backend shutting down...")
    await close_redis()
    await close_arq_pool()


app = FastAPI(
    title="سامانه مدیریت ارتباط با مشتریان پیوند | Peyvand CRM API",
    description="Production-grade Persian CRM with strict 3-tier RBAC, Async Queue, and Generative UI",
    version="1.0.0",
    lifespan=lifespan
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# CSRF guard for cookie auth (plan 024). Cross-origin form posts can only ship
# the browser-safelisted "simple" content types; a cookie-authenticated mutating
# request carrying one of them is a CSRF attempt → 403. JSON and requests with a
# custom header (impossible to forge without CORS preflight) pass. Bearer-only
# clients send no cookies and are unaffected. The custom-header carve-out is what
# keeps same-origin FormData uploads (attachments/CSV import) working.
CSRF_SIMPLE_CONTENT_TYPES = ("text/plain", "application/x-www-form-urlencoded", "multipart/form-data")
CSRF_MUTATING_METHODS = ("POST", "PUT", "PATCH", "DELETE")
AUTH_COOKIE_NAMES = ("peyvand_access", "peyvand_refresh")


def _cors_headers(request: Request) -> dict:
    origin = request.headers.get("origin")
    headers = {}
    if origin and (origin in settings.CORS_ORIGINS or "*" in settings.CORS_ORIGINS):
        headers["Access-Control-Allow-Origin"] = origin
        headers["Access-Control-Allow-Credentials"] = "true"
        headers["Access-Control-Allow-Methods"] = "*"
        headers["Access-Control-Allow-Headers"] = "*"
    return headers


@app.middleware("http")
async def csrf_cookie_guard(request: Request, call_next):
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if (
        request.method in CSRF_MUTATING_METHODS
        and content_type in CSRF_SIMPLE_CONTENT_TYPES
        and any(name in request.cookies for name in AUTH_COOKIE_NAMES)
        and not request.headers.get("x-requested-with")
    ):
        return JSONResponse(
            status_code=status.HTTP_403_FORBIDDEN,
            content={"detail": "درخواست از نوع نامعتبر است (CSRF)."},
            headers=_cors_headers(request),
        )
    return await call_next(request)

# Correlation handle for support: the request ID travels in the response header
# only — per-request logging would need contextvars (deliberately out of scope).
@app.middleware("http")
async def request_id_middleware(request: Request, call_next):
    rid = uuid_mod.uuid4().hex[:12]
    response = await call_next(request)
    response.headers["X-Request-ID"] = rid
    return response

# API Routers
app.include_router(auth_router, prefix="/api/v1")
app.include_router(customers_router, prefix="/api/v1")
app.include_router(leads_router, prefix="/api/v1")
app.include_router(deals_router, prefix="/api/v1")
app.include_router(activities_router, prefix="/api/v1")
app.include_router(notifications_router, prefix="/api/v1")
app.include_router(reporting_router, prefix="/api/v1")
app.include_router(campaigns_router, prefix="/api/v1")
app.include_router(attachments_router, prefix="/api/v1")
app.include_router(trash_router, prefix="/api/v1")
app.include_router(automations_router, prefix="/api/v1")
app.include_router(ai_router, prefix="/api/v1")
app.include_router(system_settings_router, prefix="/api/v1")


@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "ok",
        "environment": settings.ENVIRONMENT,
        "service": "crm-backend",
        "version": "1.0.0"
    }


@app.get("/", tags=["Root"])
async def root():
    return {
        "message": "خوش آمدید - سامانه جامع CRM پیوند (Peyvand CRM)",
        "docs": "/docs",
        "health": "/health"
    }


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    # FR-009a: Persian validation errors instead of Pydantic's English default.
    # loc like ('body', 'title') -> 'title'; a bad segment type falls back to 'input'
    errors = []
    for e in exc.errors():
        loc_parts = e.get("loc", ())
        field = loc_parts[-1] if loc_parts else "input"
        if not isinstance(field, str):
            field = "input"
        msg = {
            "greater_than": "باید بزرگتر باشد", "less_than": "باید کوچکتر باشد",
            "string_too_long": "طول بیش از حد مجاز", "string_too_short": "طول کمتر از حد مجاز",
            "missing": "این فیلد الزامی است", "int_parsing": "عدد صحیح وارد کنید",
            "not_permitted": "فیلد مجاز نیست", "enum": "مقدار نامعتبر",
        }.get(e.get("type"), "مقدار نامعتبر")
        errors.append({"field": field, "message": msg})
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": errors},
        headers=_cors_headers(request),
    )


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    # Log uncaught exception safely — traceback must reach the logs (audit CORRECTNESS-08)
    logger.exception(
        "Unhandled exception on %s %s: %s",
        request.method, request.url.path, exc,
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "خطای داخلی سرور رخ داده است. لطفاً با پشتیبانی تماس بگیرید."},
        headers=_cors_headers(request),
    )
