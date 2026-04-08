"""Redis hash-based caching for CodeLens."""

import json
import os
from typing import Any, Optional

import redis
from dotenv import load_dotenv

load_dotenv()


class CacheClient:
    """Redis cache client with hash-based storage."""

    def __init__(self):
        self.redis: Optional[redis.Redis] = None
        self._memory_cache: dict[str, Any] = {}  # Fallback when Redis unavailable
        self._connect()

    def _connect(self):
        """Connect to Redis server."""
        try:
            self.redis = redis.Redis(
                host=os.getenv("REDIS_HOST", "localhost"),
                port=int(os.getenv("REDIS_PORT", 6379)),
                db=int(os.getenv("REDIS_DB", 0)),
                decode_responses=True,
                socket_connect_timeout=5,
            )
            # Test connection
            self.redis.ping()
        except Exception:
            self.redis = None

    def get(self, key: str) -> Optional[Any]:
        """Get value from cache."""
        # Try memory cache first
        if key in self._memory_cache:
            return self._memory_cache[key]

        # Try Redis
        if self.redis:
            try:
                value = self.redis.get(key)
                if value:
                    return json.loads(value)
            except Exception:
                pass

        return None

    def set(self, key: str, value: Any, ttl: int = 3600) -> bool:
        """Set value in cache with TTL."""
        # Store in memory cache
        self._memory_cache[key] = value

        # Store in Redis
        if self.redis:
            try:
                self.redis.setex(key, ttl, json.dumps(value))
                return True
            except Exception:
                pass

        return False

    def delete(self, key: str) -> bool:
        """Delete value from cache."""
        # Remove from memory cache
        self._memory_cache.pop(key, None)

        # Remove from Redis
        if self.redis:
            try:
                self.redis.delete(key)
                return True
            except Exception:
                pass

        return False

    def exists(self, key: str) -> bool:
        """Check if key exists in cache."""
        if key in self._memory_cache:
            return True

        if self.redis:
            try:
                return bool(self.redis.exists(key))
            except Exception:
                pass

        return False

    def clear(self):
        """Clear all cache."""
        self._memory_cache.clear()
        if self.redis:
            try:
                self.redis.flushdb()
            except Exception:
                pass


# Global cache instance
cache = CacheClient()


def get_cache_key(prefix: str, identifier: str) -> str:
    """Generate a cache key."""
    return f"codelens:{prefix}:{identifier}"


def get_file_analysis(file_hash: str) -> Optional[dict]:
    """Get cached file analysis."""
    key = get_cache_key("analysis", file_hash)
    return cache.get(key)


def set_file_analysis(file_hash: str, analysis: dict, ttl: int = 86400) -> bool:
    """Cache file analysis for 24 hours."""
    key = get_cache_key("analysis", file_hash)
    return cache.set(key, analysis, ttl)


def get_function_explanation(file_hash: str, function_name: str) -> Optional[dict]:
    """Get cached function explanation."""
    key = get_cache_key("function", f"{file_hash}:{function_name}")
    return cache.get(key)


def set_function_explanation(
    file_hash: str, function_name: str, explanation: dict, ttl: int = 86400
) -> bool:
    """Cache function explanation for 24 hours."""
    key = get_cache_key("function", f"{file_hash}:{function_name}")
    return cache.set(key, explanation, ttl)


def get_chat_history(file_hash: str) -> list[dict]:
    """Get cached chat history for a file."""
    key = get_cache_key("chat", file_hash)
    return cache.get(key) or []


def set_chat_history(file_hash: str, history: list[dict], ttl: int = 3600) -> bool:
    """Cache chat history for 1 hour."""
    key = get_cache_key("chat", file_hash)
    return cache.set(key, history, ttl)


def append_chat_message(file_hash: str, role: str, content: str) -> bool:
    """Append a message to chat history."""
    history = get_chat_history(file_hash)
    history.append({"role": role, "content": content})
    return set_chat_history(file_hash, history)
