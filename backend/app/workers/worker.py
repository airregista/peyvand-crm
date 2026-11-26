import logging

from arq.connections import RedisSettings
from app.core.config import settings
from app.workers.tasks import (
    dispatch_campaign_batch,
    execute_delayed_action_task,
    send_email_task,
    send_sms_task,
)

logger = logging.getLogger(__name__)


async def startup(ctx: dict) -> None:
    logger.info("ARQ worker started successfully.")


async def shutdown(ctx: dict) -> None:
    logger.info("ARQ worker shutting down.")


class WorkerSettings:
    functions = [
        send_sms_task,
        send_email_task,
        dispatch_campaign_batch,
        execute_delayed_action_task,
    ]
    on_startup = startup
    on_shutdown = shutdown
    redis_settings = RedisSettings.from_dsn(settings.REDIS_URL)
    max_jobs = 10
    job_timeout = 300
