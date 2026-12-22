"""Append-only, hash-chained audit events."""

import hashlib
import json
from typing import Any

from pydantic import BaseModel

GENESIS = "0" * 64


class Event(BaseModel):
    session_id: str
    seq: int
    at: str
    type: str
    payload: dict[str, Any]
    prev_hash: str
    hash: str


class ChainReport(BaseModel):
    intact: bool
    events: int
    head: str
    broken_at: int | None = None
    reason: str | None = None


def canonical(data: Any) -> str:
    return json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def digest(data: Any) -> str:
    return hashlib.sha256(canonical(data).encode()).hexdigest()


def event_hash(
    prev: str, session_id: str, seq: int, at: str, kind: str, payload: dict[str, Any]
) -> str:
    body = {"session_id": session_id, "seq": seq, "at": at, "type": kind, "payload": payload}
    return hashlib.sha256((prev + canonical(body)).encode()).hexdigest()


def seal(
    previous: Event | None, session_id: str, at: str, kind: str, payload: dict[str, Any]
) -> Event:
    seq = previous.seq + 1 if previous else 1
    prev = previous.hash if previous else GENESIS
    return Event(
        session_id=session_id,
        seq=seq,
        at=at,
        type=kind,
        payload=payload,
        prev_hash=prev,
        hash=event_hash(prev, session_id, seq, at, kind, payload),
    )


def verify(events: list[Event]) -> ChainReport:
    prev = GENESIS
    for i, e in enumerate(events, start=1):
        reason = None
        if e.seq != i:
            reason = f"Event {i} is missing"
        elif e.prev_hash != prev:
            reason = f"Event {i} does not follow the one before it"
        elif e.hash != event_hash(prev, e.session_id, e.seq, e.at, e.type, e.payload):
            reason = f"Event {i} was changed after it was recorded"
        if reason:
            return ChainReport(
                intact=False, events=len(events), head=events[-1].hash, broken_at=i, reason=reason
            )
        prev = e.hash
    return ChainReport(
        intact=bool(events),
        events=len(events),
        head=prev,
        reason=None if events else "No events recorded",
    )
