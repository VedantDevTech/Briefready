"""Lightweight sliding-window in-memory rate limiters for public intake, AI & guest demo endpoints."""

from __future__ import annotations

import threading
import time
from collections import defaultdict, deque


class SlidingWindowRateLimiter:
    """Thread-safe per-key sliding-window rate limiter."""

    def __init__(self, max_requests: int = 5, window_seconds: int = 300) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._buckets[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                return False
            bucket.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._buckets.clear()


public_enquiry_limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=300)
public_ai_limiter = SlidingWindowRateLimiter(max_requests=3, window_seconds=300)
# Strict per-IP limit for unauthenticated guest demo mode
guest_demo_limiter = SlidingWindowRateLimiter(max_requests=4, window_seconds=600)
