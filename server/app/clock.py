"""The injected server clock (TIM-1, DEM-1, ADR-0009). Only SystemClock reads the system time."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Protocol

IST = timezone(timedelta(hours=5, minutes=30), "IST")


class Clock(Protocol):
    def now(self) -> datetime: ...


class SystemClock:
    def now(self) -> datetime:
        return datetime.now(IST)


def to_instant(moment: datetime) -> str:
    """The contract's instant format, always in India Standard Time (CONTRACTS §0)."""
    return moment.astimezone(IST).isoformat()
