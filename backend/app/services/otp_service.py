import json
import secrets
from fastapi import HTTPException, status
from redis.asyncio import Redis

from app.core.config import settings


class OtpService:
    def __init__(self, redis: Redis):
        self.redis = redis

    async def request_otp(self, phone: str) -> str:
        rate_key = f"otp_rate:{phone}"
        otp_key = f"otp:{phone}"

        # 1. Rate limiting: max 5 requests per 10 minutes — atomic INCR; expire only on first hit
        current_requests = await self.redis.incr(rate_key)
        if current_requests == 1:
            await self.redis.expire(rate_key, 600)
        if current_requests > 5:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="سقف مجاز درخواست کد پیامکی ۵ بار در ۱۰ دقیقه است. لطفاً بعداً تلاش فرمایید.",
            )

        # 2. Generate 5-digit OTP
        # In dev mode, deterministic code for standard test accounts or random 5-digit
        # Bypass branch returns before delivery — deterministic code needs no SMS
        if settings.DEV_OTP_BYPASS and phone in settings.DEV_BYPASS_PHONES:
            code = "12345"
            payload = {"code": code, "attempts": 0}
            await self.redis.set(otp_key, json.dumps(payload), ex=settings.OTP_TTL_SECONDS)
            return code
        else:
            code = str(secrets.randbelow(90000) + 10000)  # CSPRNG; 5-digit, same distribution as before

        payload = {
            "code": code,
            "attempts": 0,
        }

        # 3. Store in Redis with TTL 120s
        await self.redis.set(otp_key, json.dumps(payload), ex=settings.OTP_TTL_SECONDS)

        # 4. Deliver via fast pattern provider (sandbox falls back to log-only)
        from app.services.providers import send_otp_sms
        result = await send_otp_sms(phone, code)
        if not result.ok:
            # delivery failed — the OTP is useless; surface 503 so the user retries later
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="سرویس ارسال پیامک در دسترس نیست. لطفاً بعداً تلاش کنید یا با پشتیبانی تماس بگیرید.",
            )

        return code

    async def verify_otp(self, phone: str, input_code: str) -> bool:
        otp_key = f"otp:{phone}"
        raw_data = await self.redis.get(otp_key)

        if not raw_data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="کد یکبار مصرف منقضی شده یا درخواست نشده است.",
            )

        data = json.loads(raw_data)
        stored_code = str(data.get("code"))
        attempts = int(data.get("attempts", 0))

        if attempts >= 3:
            await self.redis.delete(otp_key)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="تعداد تلاش‌های ناموفق بیش از ۳ بار بوده است. لطفاً کد جدید دریافت کنید.",
            )

        if input_code != stored_code:
            data["attempts"] = attempts + 1
            # Preserve remaining TTL
            ttl = await self.redis.ttl(otp_key)
            if ttl > 0:
                await self.redis.set(otp_key, json.dumps(data), ex=ttl)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="کد تایید وارد شده نادرست است.",
            )

        # Success - clean up OTP key
        await self.redis.delete(otp_key)
        return True
