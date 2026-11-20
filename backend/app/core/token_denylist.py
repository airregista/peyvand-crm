"""plan 026: Redis jti denylist. A revoked token dies at its own expiry —
the entry TTL equals the token's remaining life, so no cleanup job is needed."""
from datetime import datetime, timezone

from redis.asyncio import Redis

DENYLIST_PREFIX = "auth:denied:"


def _remaining_seconds(payload: dict) -> int:
    exp = payload.get("exp")
    if not exp:
        return 0
    return max(0, int(exp) - int(datetime.now(timezone.utc).timestamp()))


async def revoke_token(redis: Redis, payload: dict) -> None:
    """Blacklist a decoded token's jti for its remaining lifetime."""
    ttl = _remaining_seconds(payload)
    if payload.get("jti") and ttl > 0:
        await redis.set(f"{DENYLIST_PREFIX}{payload['jti']}", "1", ex=ttl)


async def is_revoked(redis: Redis, payload: dict) -> bool:
    jti = payload.get("jti")
    if not jti:
        return False  # tokens without jti predate the denylist — never revoked
    return bool(await redis.exists(f"{DENYLIST_PREFIX}{jti}"))
