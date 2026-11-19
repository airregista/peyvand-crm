import json
import random
from fastapi import HTTPException, status
from redis.asyncio import Redis

from app.core.config import settings


class OtpService:
    def __init__(self, redis: Redis):
        self.redis = redis

    async def request_otp(self, phone: str) -> str:
        rate_key = f"otp_rate:{phone}"
        otp_key = f"otp:{phone}"

        # 1. Rate limiting: max 5 requests per 10 minutes (600 seconds)
        current_requests = await self.redis.get(rate_key)
        if current_requests and int(current_requests) >= 5:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="سقف مجاز درخواست کد پیامکی ۵ بار در ۱۰ دقیقه است. لطفاً بعداً تلاش فرمایید.",
            )

        if current_requests is None:
            await self.redis.set(rate_key, 1, ex=600)
        else:
            await self.redis.incr(rate_key)

        # 2. Generate 5-digit OTP
        # In dev mode, deterministic code for standard test accounts or random 5-digit
        if settings.ENVIRONMENT == "development" and phone in ["09121234567", "09129876543", "09121111111"]:
            code = "12345"
        else:
            code = str(random.randint(10000, 99999))

        payload = {
            "code": code,
            "attempts": 0,
        }

        # 3. Store in Redis with TTL 120s
        await self.redis.set(otp_key, json.dumps(payload), ex=settings.OTP_TTL_SECONDS)

        # 4. Mock SMS dispatch (sandbox logging)
        print(f"[SMS Gateway Mock] Sent OTP [{code}] to [{phone}] (TTL: {settings.OTP_TTL_SECONDS}s)")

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
