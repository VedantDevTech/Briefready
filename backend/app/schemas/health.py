"""Pydantic schemas for health endpoint."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Health check response payload."""

    status: Literal["ok"] = "ok"
    service: str
    version: str
    environment: str
    phase: str = "phase-1"
    timestamp: datetime
