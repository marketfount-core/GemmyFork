import redis.asyncio as async_redis
import redis as sync_redis # Standard synchronous client
from contextlib import asynccontextmanager

# 1. ASYNC CLIENT (For FastAPI / callbacks.py)
# This assumes Redis is running on localhost:6379
redis_client = async_redis.Redis(host='localhost', port=6379, db=0, decode_responses=True)

# 2. SYNC CLIENT (For Celery / tasks.py)
# Celery tasks are synchronous, so they need a blocking client
sync_redis_client = sync_redis.Redis(host='localhost', port=6379, db=0, decode_responses=True)

@asynccontextmanager
async def get_redis():
    """Provides a managed Redis client connection."""
    try:
        yield redis_client
    finally:
        pass

async def add_to_deny_list(token: str, expires_in: int):
    """Adds a token to the deny list using the async client."""
    await redis_client.setex(name=f"deny_list:{token}", time=expires_in, value="invalidated")

async def is_in_deny_list(token: str) -> bool:
    """Checks if a token is in the deny list using the async client."""
    return await redis_client.exists(f"deny_list:{token}")