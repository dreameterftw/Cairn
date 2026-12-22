"""Domain models: what a session holds. Trust and status are derived, never stored."""

import secrets
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel, Field

from cairn.pack import Bilingual

Value = float | bool | str
Source = Literal["voice", "typed", "form", "ocr", "photo"]
Trust = Literal["verified", "needs_confirmation", "unresolved"]
RecordStatus = Literal["complete", "incomplete", "inconsistent", "needs_expert_review"]
SessionStatus = Literal["IN_PROGRESS", "SUBMITTED", "RETURNED", "ACCEPTED_FOR_RECORD"]
StepStatus = Literal["PENDING", "CAPTURED", "NEEDS_CONFIRMATION", "BLOCKED", "COMPLETE"]


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


def new_id(prefix: str, size: int = 6) -> str:
    return f"{prefix}_{secrets.token_urlsafe(size)}"


class Evidence(BaseModel):
    type: Literal["audio", "text", "photo", "form", "ocr"]
    ref_id: str
    quote: str | None = None
    region: list[float] | None = None
    """x, y, width, height as fractions of the photo."""
    t_start: float | None = None
    t_end: float | None = None


class Observation(BaseModel):
    """One reading of one field from one source."""

    id: str = Field(default_factory=lambda: new_id("obs"))
    value: Value
    unit: str | None = None
    said: str | None = None
    source: Source
    evidence: Evidence
    hedged: bool = False
    unit_assumed: bool = False
    confidence: float | None = None
    audio_ok: bool = True
    second_reading: Literal["none", "agrees", "differs", "model_only"] = "none"
    options: list[Value] = []
    at: str = Field(default_factory=now)
    active: bool = True
    dropped: str | None = None


class Fact(BaseModel):
    field: str
    observations: list[Observation] = []
    confirmed: bool = False
    cannot_provide: str | None = None

    @property
    def active(self) -> list[Observation]:
        return [o for o in self.observations if o.active]

    def drop(self, reason: str, keep: str | None = None) -> None:
        for o in self.observations:
            if o.active and o.id != keep:
                o.active, o.dropped = False, reason


class Segment(BaseModel):
    start: float
    end: float
    text: str
    conf: float


class AudioQuality(BaseModel):
    verdict: Literal["good", "noisy", "clipped", "quiet", "short", "unknown"]
    snr_db: float | None = None
    clipped_ratio: float | None = None
    seconds: float | None = None


class Turn(BaseModel):
    id: str = Field(default_factory=lambda: new_id("turn"))
    source: Literal["voice", "typed", "form"]
    text: str
    language: str | None = None
    confidence: float | None = None
    segments: list[Segment] = []
    quality: AudioQuality | None = None
    provider: str | None = None
    synthetic: bool = False
    audio_kept: bool = False
    at: str = Field(default_factory=now)


class OcrLine(BaseModel):
    text: str
    conf: float
    region: list[float]


class Photo(BaseModel):
    id: str = Field(default_factory=lambda: new_id("photo", 12))
    field: str
    sha256: str
    phash: str
    width: int
    height: int
    sharpness: float
    brightness: float
    faces: int = 0
    faces_blurred: bool = False
    taken_at: str | None = None
    gps: tuple[float, float] | None = None
    problems: list[str] = []
    accepted: bool = True
    replaced: bool = False
    ocr: list[OcrLine] | None = None
    at: str = Field(default_factory=now)


class Question(BaseModel):
    """Something heard but not usable yet."""

    field: str
    kind: Literal[
        "ambiguous", "unit_mismatch", "negated", "not_exact", "say_full_date", "quote_missing"
    ]
    options: list[Value] = []
    quote: str | None = None


class Ticket(BaseModel):
    id: str = Field(default_factory=lambda: new_id("tkt"))
    question: str
    category: str
    rule_id: str
    escalate_to: str
    refusal: Bilingual
    context: str
    urgent: bool = False
    evidence_refs: list[str] = []
    status: Literal["open", "resolved"] = "open"
    answer: str | None = None
    answered_by: str | None = None
    at: str = Field(default_factory=now)
    resolved_at: str | None = None


class Comment(BaseModel):
    author: Literal["reviewer", "worker"]
    text: str
    fields: list[str] = []
    at: str = Field(default_factory=now)


class Session(BaseModel):
    id: str = Field(default_factory=lambda: new_id("s", 16))
    pack_id: str
    lang: Literal["en", "hi", "hinglish"] = "en"
    status: SessionStatus = "IN_PROGRESS"
    keep_audio: bool = False
    synthetic: bool = False
    created_at: str = Field(default_factory=now)
    updated_at: str = Field(default_factory=now)
    submitted_at: str | None = None
    facts: dict[str, Fact] = {}
    turns: list[Turn] = []
    photos: list[Photo] = []
    questions: dict[str, Question] = {}
    tickets: list[Ticket] = []
    comments: list[Comment] = []
    returned_fields: list[str] = []
    values_at_return: dict[str, Value | None] = {}
    decision_note: str | None = None
    processed: list[str] = []
    """Client request ids already handled, so an offline retry is harmless."""

    def fact(self, field: str) -> Fact:
        return self.facts.setdefault(field, Fact(field=field))

    def photo_for(self, field: str) -> Photo | None:
        live = [p for p in self.photos if p.field == field and p.accepted and not p.replaced]
        return live[-1] if live else None

    @property
    def open_tickets(self) -> list[Ticket]:
        return [t for t in self.tickets if t.status == "open"]


class Fix(BaseModel):
    action: Literal["say_again", "confirm", "choose", "take_photo", "blur_faces", "wait_expert"]
    label: Bilingual


class Issue(BaseModel):
    id: str
    code: str
    severity: Literal["blocker", "warning"]
    field: str | None = None
    message: Bilingual
    fix: Fix


class FactView(BaseModel):
    field: str
    label: Bilingual
    type: str
    value: Value | None
    unit: str | None
    display: Bilingual | None
    trust: Trust
    trust_reasons: list[Bilingual]
    reason_codes: list[str]
    options: list[Value] = []
    confirmed: bool
    evidence: list[Evidence]
    history: list[Observation]
    cannot_provide: str | None = None
    required: bool
    changed_since_return: bool = False


class StepView(BaseModel):
    id: str
    title: Bilingual
    status: StepStatus


class Prompt(BaseModel):
    kind: Literal["ask", "confirm", "choose", "photo", "done"]
    step_id: str | None = None
    fields: list[str] = []
    text: Bilingual
    options: list[Value] = []
    hint: Bilingual | None = None


class Reply(BaseModel):
    kind: Literal["captured", "repeat", "refused", "confirmed", "info", "photo_rejected"]
    text: Bilingual
