# server/app/redis_client.py
import redis.asyncio as redis
from contextlib import asynccontextmanager

# We'll use an async client for modern performance.
# This assumes Redis is running on localhost:6379 (Docker default)
redis_client = redis.Redis(host='localhost', port=6379, db=0, decode_responses=True)

@asynccontextmanager
async def get_redis():
    """Provides a managed Redis client connection."""
    try:
        yield redis_client
    finally:
        # For a connection pool, you'd release. For a single client,
        # we can keep it open or close, but for simplicity, we'll keep it.
        # In a real app, we'd manage a connection pool.
        pass

async def add_to_deny_list(token: str, expires_in: int):
    """Adds a token to the deny list with an expiration."""
    await redis_client.setex(name=f"deny_list:{token}", time=expires_in, value="invalidated")

async def is_in_deny_list(token: str) -> bool:
    """Checks if a token is in the deny list."""
    return await redis_client.exists(f"deny_list:{token}")