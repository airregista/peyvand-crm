from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    ENVIRONMENT: str = "development"
    SECRET_KEY: str = "crm-super-secret-dev-key-change-in-production-min-32-chars"
    # Explicit opt-in for the fixed dev OTP code (12345) on seeded phones.
    # Never enable in production; guarded at boot (main.py).
    DEV_OTP_BYPASS: bool = False
    # Phones seeded by app.initial_data; also used by the dev OTP bypass (plan 005 flag).
    DEV_BYPASS_PHONES: list[str] = ["09121234567", "09129876543", "09121111111"]
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    OTP_TTL_SECONDS: int = 120

    UPLOAD_DIR: Path = Path(__file__).resolve().parent.parent.parent / "uploads"
    # Single source of truth for the attachment upload cap (attachments.py reads this).
    MAX_UPLOAD_SIZE_BYTES: int = 10 * 1024 * 1024

    DATABASE_URL: str = "postgresql+asyncpg://crm_user:crm_pass@localhost:5432/crm_db"
    REDIS_URL: str = "redis://localhost:6379/0"

    # Gateway Keys (empty = mock sandbox)
    # SMS_PROVIDER: optional explicit provider selection (KAVENEGAR | SMS_IR);
    # None = first set key wins; no keys at all = sandbox (log-only delivery)
    SMS_PROVIDER: str | None = None
    KAVENEGAR_API_KEY: str = ""
    KAVENEGAR_OTP_TEMPLATE: str = "peyvand-verify"
    SMS_IR_API_KEY: str = ""
    SMS_IR_LINE_NUMBER: str = ""
    SMS_IR_OTP_TEMPLATE_ID: int = 100000
    PAKAT_API_KEY: str = ""

    # SMTP (email gateway; empty SMTP_HOST = email sandbox)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASS: str = ""

    # AI Keys (empty = mock agent)
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"
    OPENAI_API_KEY: str = ""
    # Explicit provider selection (gemini | openai); None = first set key wins
    LLM_PROVIDER: str | None = None

    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]

    # Auth cookies (plan 024): HttpOnly, so JS never sees the tokens.
    # COOKIE_SECURE must stay False only for local dev; the production boot
    # guard in main.py refuses insecure cookie config.
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"
    COOKIE_DOMAIN: str | None = None

    _root_env = Path(__file__).resolve().parent.parent.parent.parent / ".env"
    model_config = SettingsConfigDict(
        env_file=str(_root_env) if _root_env.exists() else ".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
