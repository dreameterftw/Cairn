"""Session use cases. Each public method makes one change and records it in the audit chain."""

import hashlib
import threading
from datetime import datetime
from functools import lru_cache
from typing import Literal

from pydantic import BaseModel

from cairn import assess, extract, flow, guard, llm, ocr, photo
from cairn import messages as msg
from cairn.asr import MockAsr, OnPart, build_asr
from cairn.audio import assess_audio
from cairn.audit import ChainReport, verify
from cairn.config import Settings
from cairn.extract import Candidate, Extraction
from cairn.messages import bi
from cairn.models import (
    AudioQuality,
    Comment,
    Evidence,
    FactView,
    Issue,
    Observation,
    Photo,
    Prompt,
    Question,
    RecordStatus,
    Reply,
    Session,
    SessionStatus,
    StepView,
    Ticket,
    Turn,
    Value,
    now,
)
from cairn.pack import Bilingual, FieldSpec, Pack, PackReport, check_pack, load_packs
from cairn.quantities import convert, parse_quantities
from cairn.store import NewEvent, Store, state_digest
from cairn.text import normalize

UNUSABLE_CONFIDENCE = 0.35
YES_CONFIDENCE = 0.5
NO_SPEECH = {"short", "quiet"}


class NotAllowed(Exception):
    """The request conflicts with the current state. The message is shown to the user."""

    def __init__(self, message: str, issues: list[Issue] | None = None):
        super().__init__(message)
        self.issues = issues or []


class SessionView(BaseModel):
    id: str
    status: SessionStatus
    lang: str
    synthetic: bool
    keep_audio: bool
    created_at: str
    updated_at: str
    submitted_at: str | None
    pack: Pack
    steps: list[StepView]
    facts: list[FactView]
    issues: list[Issue]
    prompt: Prompt
    record_status: RecordStatus
    turns: list[Turn]
    photos: list[Photo]
    tickets: list[Ticket]
    comments: list[Comment]
    returned_fields: list[str]
    decision_note: str | None
    audit_head: str
    reply: Reply | None = None


class AuditReport(ChainReport):
    matches_record: bool
    files_ok: bool


class PackSummary(BaseModel):
    id: str
    title: Bilingual
    description: Bilingual
    synthetic_notice: str | None
    languages: list[str]
    steps: int
    imported: bool


@lru_cache(maxsize=64)
def parse_pack(source: str) -> Pack:
    pack = check_pack(source).pack
    if pack is None:
        raise ValueError("Stored pack no longer loads")
    return pack


def spoken_words(pack: Pack) -> list[str]:
    """Names of the task's fields and choices, without anything that could suggest a value."""
    names = [w for f in pack.fields if f.type != "photo" for w in f.synonyms]
    names += [w for f in pack.fields for o in f.options for w in o.synonyms]
    return [n for n in names if not parse_quantities(n)]


class CairnService:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.store = Store(settings.data_dir)
        self.asr = build_asr(settings)
        self.demo_asr = MockAsr()
        self.lock = threading.RLock()
        self._shipped = {k: source for k, (_, source) in load_packs(settings.packs_dir).items()}

    # Packs

    def packs(self) -> list[PackSummary]:
        imported = self.store.imported_packs()
        found = []
        for source in {**self._shipped, **imported}.values():
            pack = parse_pack(source)
            found.append(
                PackSummary(
                    id=pack.id,
                    title=pack.title,
                    description=pack.description,
                    synthetic_notice=pack.synthetic_notice,
                    languages=list(pack.languages),
                    steps=len(pack.steps),
                    imported=pack.id in imported,
                )
            )
        return found

    def pack_source(self, pack_id: str) -> str:
        source = self.store.imported_packs().get(pack_id) or self._shipped.get(pack_id)
        if source is None:
            raise NotAllowed("That task pack does not exist")
        return source

    def pack(self, pack_id: str) -> Pack:
        return parse_pack(self.pack_source(pack_id))

    def import_pack(self, source: str) -> PackReport:
        report = check_pack(source)
        if report.pack:
            if report.pack.id in self._shipped:
                raise NotAllowed("A built-in pack already uses this id. Choose another id.")
            self.store.save_pack(report.pack.id, source)
        return report

    # Reading

    def view(self, session_id: str, reply: Reply | None = None) -> SessionView:
        session, source = self.store.load(session_id)
        return self._view(session, parse_pack(source), reply)

    def _view(self, session: Session, pack: Pack, reply: Reply | None = None) -> SessionView:
        facts = assess.fact_views(session, pack)
        issues = assess.all_issues(session, pack)
        events = self.store.events(session.id)
        shared = session.model_dump(
            include={
                "id",
                "status",
                "lang",
                "synthetic",
                "keep_audio",
                "created_at",
                "updated_at",
                "submitted_at",
                "turns",
                "photos",
                "tickets",
                "comments",
                "returned_fields",
                "decision_note",
            }
        )
        return SessionView(
            **shared,
            pack=pack,
            facts=facts,
            issues=issues,
            steps=assess.step_views(session, pack, facts),
            prompt=flow.next_prompt(session, pack, facts),
            record_status=assess.record_status(session, issues),
            audit_head=events[-1].hash if events else "",
            reply=reply,
        )

    def audit(self, session_id: str, alter: int | None = None) -> AuditReport:
        """`alter` checks a copy with one event changed. The stored record is never touched."""
        session, _ = self.store.load(session_id)
        events = self.store.events(session_id)
        if alter is not None:
            if not session.synthetic or not 1 <= alter <= len(events):
                raise NotAllowed("Only an event in a demo record can be altered for this test")
            changed = events[alter - 1]
            payload = {**changed.payload, "altered_for_demo": True}
            events[alter - 1] = changed.model_copy(update={"payload": payload})
        chain = verify(events)
        matches = bool(events) and events[-1].payload.get("state") == state_digest(session)
        return AuditReport(
            **chain.model_dump(), matches_record=matches, files_ok=self._files_ok(session)
        )

    def _files_ok(self, session: Session) -> bool:
        for p in session.photos:
            if not p.accepted:
                continue
            path = self.store.photos / p.id
            if not path.exists() or hashlib.sha256(path.read_bytes()).hexdigest() != p.sha256:
                return False
        return True

    # Worker actions

    def start(
        self, pack_id: str, lang: Literal["en", "hi", "hinglish"], keep_audio: bool, synthetic: bool
    ) -> SessionView:
        source = self.pack_source(pack_id)
        session = Session(pack_id=pack_id, lang=lang, keep_audio=keep_audio, synthetic=synthetic)
        pack_hash = hashlib.sha256(source.encode()).hexdigest()
        payload = {"pack": pack_id, "pack_sha256": pack_hash, "lang": lang, "synthetic": synthetic}
        with self.lock:
            self.store.create(session, source, [("session_started", payload)])
            return self.view(session.id)

    def say(
        self, session_id: str, text: str, focus: list[str], replace: bool, request_id: str | None
    ) -> SessionView:
        turn = Turn(source="typed", text=normalize(text))
        return self._take_turn(session_id, turn, focus, replace, request_id)

    def hear(
        self,
        session_id: str,
        audio: bytes,
        focus: list[str],
        replace: bool,
        request_id: str | None,
        on_part: OnPart | None = None,
    ) -> SessionView:
        session, source = self.store.load(session_id)
        quality = assess_audio(audio)
        if quality.verdict in NO_SPEECH:
            return self._unheard(session_id, quality, request_id)
        asr = self.demo_asr if session.synthetic else self.asr
        heard = asr.transcribe(audio, session.lang, spoken_words(parse_pack(source)), on_part)
        turn = Turn(
            source="voice",
            text=normalize(heard.text),
            language=heard.language,
            confidence=heard.confidence,
            segments=heard.segments,
            quality=quality,
            provider=asr.name,
            synthetic=heard.synthetic,
            audio_kept=session.keep_audio,
        )
        if session.keep_audio:
            (self.store.audio / turn.id).write_bytes(audio)
        return self._take_turn(session_id, turn, focus, replace, request_id)

    def _unheard(
        self, session_id: str, quality: AudioQuality, request_id: str | None
    ) -> SessionView:
        with self.lock:
            session, pack = self._open(session_id)
            _mark(session, request_id)
            self.store.save(session, [("audio_unusable", {"quality": quality.model_dump()})])
            reply = Reply(kind="repeat", text=msg.REPEAT[quality.verdict])
            return self._view(session, pack, reply)

    def _take_turn(
        self, session_id: str, turn: Turn, focus: list[str], replace: bool, request_id: str | None
    ) -> SessionView:
        second = None
        if self.settings.llm_enabled:
            _, source = self.store.load(session_id)
            second = llm.read(turn.text, parse_pack(source), self.settings)
        with self.lock:
            session, pack = self._open(session_id)
            if request_id and request_id in session.processed:
                return self._view(session, pack)
            _mark(session, request_id)
            prompt = flow.next_prompt(session, pack, assess.fact_views(session, pack))
            session.turns.append(turn)
            events: list[NewEvent] = [("turn", _turn_payload(turn))]
            reply = _TurnHandler(session, pack, turn, second, events).handle(prompt, focus, replace)
            self.store.save(session, events)
            return self._view(session, pack, reply)

    def add_form(
        self, session_id: str, values: dict[str, str], request_id: str | None
    ) -> SessionView:
        """Values copied from a paper form or plan sheet. They can contradict what was said."""
        with self.lock:
            session, pack = self._open(session_id)
            if request_id and request_id in session.processed:
                return self._view(session, pack)
            _mark(session, request_id)
            events: list[NewEvent] = []
            for key, text in values.items():
                if not pack.has(key) or not text.strip():
                    continue
                turn = Turn(source="form", text=normalize(text))
                session.turns.append(turn)
                events.append(("form_value", {**_turn_payload(turn), "field": key}))
                _TurnHandler(session, pack, turn, None, events).read_only([key])
            if not events:
                raise NotAllowed("Enter at least one value from the form")
            self.store.save(session, events)
            done = bi("Form values added.", "फ़ॉर्म के आँकड़े जुड़ गए।")
            return self._view(session, pack, Reply(kind="captured", text=done))

    def add_photo(
        self, session_id: str, field: str, data: bytes, request_id: str | None
    ) -> SessionView:
        with self.lock:
            session, pack = self._open(session_id)
            if request_id and request_id in session.processed:
                return self._view(session, pack)
            if not pack.has(field):
                raise NotAllowed("This task has no such item")
            _mark(session, request_id)
            spec = pack.field(field)
            taken = self._inspect(session, pack, spec, data)
            events: list[NewEvent] = [("photo", _photo_payload(taken))]
            if taken.accepted:
                self._keep_photo(session, taken, data)
                _read_photo_number(session, spec, taken, events)
            session.photos.append(taken)
            self.store.save(session, events)
            return self._view(session, pack, _photo_reply(taken))

    def _inspect(self, session: Session, pack: Pack, spec: FieldSpec, data: bytes) -> Photo:
        check = photo.check_photo(data, self.settings.blur_threshold)
        others = [
            p for p in session.photos if p.accepted and not p.replaced and p.field != spec.key
        ]
        problems = list(check.problems)
        if any(p.sha256 == check.sha256 or photo.looks_same(p.phash, check.phash) for p in others):
            problems.append("duplicate")
        elsewhere = [] if session.synthetic else self.store.fingerprints_elsewhere(session.id)
        if any(photo.looks_same(h, check.phash) for h in elsewhere):
            problems.append("used_in_other_record")
        limit = pack.photo_max_age_hours
        if limit and check.taken_at and photo.hours_before(check.taken_at, datetime.now()) > limit:
            problems.append("old")
        if check.gps and any(
            p.gps and photo.distance_km(p.gps, check.gps) > photo.FAR_KM for p in others
        ):
            problems.append("far_away")
        accepted = not msg.REJECTING & set(problems)
        details = check.model_dump(exclude={"problems"})
        lines = ocr.read_text(data) if accepted and spec.ocr else None
        return Photo(field=spec.key, **details, problems=problems, accepted=accepted, ocr=lines)

    def _keep_photo(self, session: Session, taken: Photo, data: bytes) -> None:
        (self.store.photos / taken.id).write_bytes(data)
        for p in session.photos:
            if p.field == taken.field:
                p.replaced = True
        session.fact(taken.field).cannot_provide = None
        if not session.synthetic:
            self.store.add_fingerprint(taken.id, session.id, taken.phash)

    def blur_faces(self, session_id: str, photo_id: str) -> SessionView:
        with self.lock:
            session, pack = self._open(session_id)
            taken = _find_photo(session, photo_id)
            path = self.store.photos / taken.id
            blurred = photo.blur_faces(path.read_bytes())
            path.write_bytes(blurred)
            before, taken.sha256 = taken.sha256, hashlib.sha256(blurred).hexdigest()
            taken.faces_blurred, taken.problems = (
                True,
                [p for p in taken.problems if p != "face_visible"],
            )
            payload = {"photo": taken.id, "sha256_before": before, "sha256_after": taken.sha256}
            self.store.save(session, [("faces_blurred", payload)])
            text = bi(
                "Face blurred. The original was deleted.", "चेहरा धुंधला किया। मूल फ़ोटो मिटा दी गई।"
            )
            return self._view(session, pack, Reply(kind="info", text=text))

    def confirm(
        self,
        session_id: str,
        fields: list[str],
        action: Literal["yes", "no", "choose"],
        value: Value | None,
        request_id: str | None,
    ) -> SessionView:
        with self.lock:
            session, pack = self._open(session_id)
            if request_id and request_id in session.processed:
                return self._view(session, pack)
            _mark(session, request_id)
            events: list[NewEvent] = []
            reply = _Answers(session, pack, events).apply(fields, action, value)
            self.store.save(session, events)
            return self._view(session, pack, reply)

    def cannot_provide(self, session_id: str, field: str, reason: str) -> SessionView:
        with self.lock:
            session, pack = self._open(session_id)
            if not pack.has(field):
                raise NotAllowed("This task has no such item")
            session.fact(field).cannot_provide = reason
            self.store.save(session, [("cannot_provide", {"field": field, "reason": reason})])
            text = bi("Noted. This stays open in the report.", "लिख लिया। रिपोर्ट में यह बाकी दिखेगा।")
            return self._view(session, pack, Reply(kind="info", text=text))

    def ask(
        self, session_id: str, question: str, request_id: str | None, urgent: bool = False
    ) -> SessionView:
        with self.lock:
            session, pack = self._open(session_id)
            if request_id and request_id in session.processed:
                return self._view(session, pack)
            _mark(session, request_id)
            text = normalize(question)
            classify = guard.report_danger if urgent else guard.classify_question
            hit = classify(text, pack)
            events: list[NewEvent] = []
            ticket = _escalate(session, pack, text, hit, None, events)
            self.store.save(session, events)
            return self._view(session, pack, Reply(kind="refused", text=ticket.refusal))

    def submit(self, session_id: str, acknowledge_gaps: bool) -> SessionView:
        with self.lock:
            session, pack = self._open(session_id)
            issues = assess.all_issues(session, pack)
            blockers = [i for i in issues if i.severity == "blocker"]
            if blockers and not acknowledge_gaps:
                raise NotAllowed("Some items are still open", blockers)
            session.status, session.submitted_at = "SUBMITTED", now()
            payload = {
                "record_status": assess.record_status(session, issues),
                "open_items": [i.id for i in blockers],
            }
            self.store.save(session, [("submitted", payload)])
            text = bi("Sent for review.", "समीक्षा के लिए भेज दिया।")
            return self._view(session, pack, Reply(kind="info", text=text))

    def _open(self, session_id: str) -> tuple[Session, Pack]:
        """Loads a session that the worker may still change."""
        session, source = self.store.load(session_id)
        if session.status not in ("IN_PROGRESS", "RETURNED"):
            raise NotAllowed("This record was already sent and can no longer be changed")
        return session, parse_pack(source)


def _mark(session: Session, request_id: str | None) -> None:
    if request_id:
        session.processed = [*session.processed[-199:], request_id]


def _turn_payload(turn: Turn) -> dict:
    return turn.model_dump(
        include={"id", "source", "text", "language", "confidence", "provider", "synthetic"}
    )


def _photo_payload(p: Photo) -> dict:
    return p.model_dump(
        include={"id", "field", "sha256", "sharpness", "brightness", "problems", "accepted"}
    )


def _photo_reply(p: Photo) -> Reply:
    if not p.accepted:
        reason = next(x for x in p.problems if x in msg.REJECTING)
        return Reply(kind="photo_rejected", text=msg.PHOTO_PROBLEMS[reason])
    if p.problems:
        return Reply(kind="info", text=msg.PHOTO_PROBLEMS[p.problems[0]])
    return Reply(kind="captured", text=bi("Clear photo. Added.", "फ़ोटो साफ़ है। जुड़ गई।"))


def _find_photo(session: Session, photo_id: str) -> Photo:
    for p in session.photos:
        if p.id == photo_id and p.accepted:
            return p
    raise NotAllowed("That photo is not in this record")


def _read_photo_number(
    session: Session, spec: FieldSpec, taken: Photo, events: list[NewEvent]
) -> None:
    """Adds a reading from OCR only when the photo shows exactly one number that fits."""
    if spec.type != "number" or not taken.ocr:
        return
    fits = [
        (line, value, q.unit)
        for line in taken.ocr
        if line.conf >= ocr.MIN_CONFIDENCE
        for q in parse_quantities(normalize(line.text))
        if (value := convert(q.value, q.unit, spec.unit)) is not None
    ]
    if len(fits) != 1:
        return
    line, value, unit = fits[0]
    evidence = Evidence(type="ocr", ref_id=taken.id, quote=line.text, region=line.region)
    seen = Observation(
        value=value,
        unit=spec.unit,
        said=line.text,
        source="ocr",
        evidence=evidence,
        confidence=line.conf,
        unit_assumed=unit is None and spec.unit is not None,
    )
    _record(session, spec.key, seen, events)


def _record(session: Session, field: str, seen: Observation, events: list[NewEvent]) -> None:
    fact = session.fact(field)
    agrees = any(assess.same(o.value, seen.value) for o in fact.active)
    fact.confirmed = fact.confirmed and agrees
    fact.cannot_provide = None
    fact.observations.append(seen)
    session.questions.pop(field, None)
    payload = seen.model_dump(mode="json", include={"id", "value", "unit", "source", "evidence"})
    events.append(("value_captured", {"field": field, **payload}))


def _escalate(
    session: Session,
    pack: Pack,
    text: str,
    hit: guard.GuardHit,
    turn: Turn | None,
    events: list[NewEvent],
) -> Ticket:
    for t in session.open_tickets:
        if t.question == text:
            return t
    known = [
        f"{f.label.en}: {f.display.en}"
        for f in assess.fact_views(session, pack)
        if f.display and f.type != "photo"
    ]
    photos = [p.id for p in session.photos if p.accepted and not p.replaced]
    ticket = Ticket(
        question=text,
        category=hit.category,
        rule_id=hit.rule_id,
        escalate_to=hit.escalate_to,
        refusal=hit.refusal,
        urgent=hit.urgent,
        context="; ".join(known) or "Nothing recorded yet",
        evidence_refs=[*([turn.id] if turn else []), *photos],
    )
    session.tickets.append(ticket)
    payload = ticket.model_dump(
        include={"id", "question", "category", "rule_id", "escalate_to", "urgent"}
    )
    events.append(("refused_and_escalated", payload))
    return ticket


class _Answers:
    """Applies yes, no and choose replies."""

    def __init__(self, session: Session, pack: Pack, events: list[NewEvent]):
        self.session, self.pack, self.events = session, pack, events

    def apply(
        self, fields: list[str], action: Literal["yes", "no", "choose"], value: Value | None
    ) -> Reply:
        unknown = [f for f in fields if not self.pack.has(f)]
        if unknown or not fields:
            raise NotAllowed("This task has no such item")
        for field in fields:
            if action == "yes":
                self._yes(field)
            elif action == "no":
                self._no(field)
            else:
                self._choose(field, value)
        if action == "no":
            return Reply(
                kind="info",
                text=bi("Removed. Please say it again.", "हटा दिया। फिर से बोलें।"),
            )
        return Reply(kind="confirmed", text=bi("Confirmed.", "पुष्टि हो गई।"))

    def _yes(self, field: str) -> None:
        fact = self.session.fact(field)
        value = assess.current_value(fact)
        if value is None:
            raise NotAllowed("There is no single value to confirm yet")
        fact.confirmed = True
        self.events.append(("confirmed", {"field": field, "value": value}))

    def _no(self, field: str) -> None:
        fact = self.session.fact(field)
        fact.drop("The worker said this was wrong")
        fact.confirmed = False
        self.session.questions.pop(field, None)
        self.events.append(("rejected_by_worker", {"field": field}))

    def _choose(self, field: str, value: Value | None) -> None:
        view = next(f for f in assess.fact_views(self.session, self.pack) if f.field == field)
        picked = next(
            (o for o in view.options if value is not None and assess.same(o, value)), None
        )
        if picked is None:
            raise NotAllowed("That is not one of the choices")
        fact = self.session.fact(field)
        match = next((o for o in fact.active if assess.same(o.value, picked)), None)
        if match is None:
            match = self._tapped(field, picked, view)
        fact.drop("The worker chose another value", keep=match.id)
        fact.confirmed = True
        self.events.append(("chosen", {"field": field, "value": picked}))

    def _tapped(self, field: str, value: Value, view: FactView) -> Observation:
        """A choice that matches no earlier reading. The tap itself is the evidence."""
        spec = self.pack.field(field)
        turn = Turn(source="typed", text=msg.show(spec, value).en)
        self.session.turns.append(turn)
        evidence = Evidence(type="text", ref_id=turn.id, quote=turn.text)
        seen = Observation(value=value, unit=spec.unit, source="typed", evidence=evidence)
        _record(self.session, field, seen, self.events)
        return seen


class _TurnHandler:
    """Works through one utterance: guard, yes/no, then values."""

    def __init__(
        self,
        session: Session,
        pack: Pack,
        turn: Turn,
        second: llm.SecondReading | None,
        events: list[NewEvent],
    ):
        self.session, self.pack, self.turn = session, pack, turn
        self.second, self.events = second, events

    def handle(self, prompt: Prompt, focus: list[str], replace: bool) -> Reply:
        refusal = self._guard()
        if refusal and self.session.tickets[-1].urgent:
            return refusal  # "ek mazdoor ke sir se khoon" is not a crew count
        confidence = self.turn.confidence
        if confidence is not None and confidence < UNUSABLE_CONFIDENCE:
            return refusal or Reply(kind="repeat", text=msg.REPEAT["low_confidence"])
        if prompt.kind == "confirm" and not focus and (answer := self._yes_no(prompt)):
            return answer
        to_app = guard.is_about_the_app(self.turn.text)
        expected = focus or prompt.fields
        found = extract.extract(
            self.turn.text, self.pack, expected, is_question=refusal is not None or to_app
        )
        fixing = replace or extract.starts_with_correction(self.turn.text)
        captured = self._apply(found, fixing)
        if refusal:
            return refusal
        if to_app and not captured:
            return Reply(kind="info", text=msg.LISTENING)
        return self._reply(found, captured)

    def read_only(self, expected: list[str]) -> None:
        self._apply(extract.extract(self.turn.text, self.pack, expected), False)

    def _guard(self) -> Reply | None:
        hit = guard.classify(self.turn.text, self.pack)
        if hit is None and self.second and self.second.authority:
            hit = guard.from_second_reader(self.second.authority)
        if hit is None:
            return None
        ticket = _escalate(self.session, self.pack, self.turn.text, hit, self.turn, self.events)
        return Reply(kind="refused", text=ticket.refusal)

    def _yes_no(self, prompt: Prompt) -> Reply | None:
        answer = extract.yes_or_no(self.turn.text)
        if answer is None:
            return None
        if self.turn.confidence is not None and self.turn.confidence < YES_CONFIDENCE:
            return Reply(kind="repeat", text=msg.REPEAT["low_confidence"])
        return _Answers(self.session, self.pack, self.events).apply(prompt.fields, answer, None)

    def _apply(self, found: Extraction, fixing: bool) -> list[str]:
        second = self._second_candidates()
        captured = []
        for c in found.candidates:
            if not extract.quote_in(self.turn.text, c.quote):
                self._reject_quote(c.field, c.quote)
                continue
            self._capture(c, second.pop(c.field, None), fixing)
            captured.append(c.field)
        for field, c in second.items():
            self._capture(c, None, fixing, model_only=True)
            captured.append(field)
        for q in found.questions:
            if q.field in captured:
                continue
            if fixing or q.kind == "negated":
                self.session.fact(q.field).drop("The worker said this was wrong")
            self.session.questions[q.field] = q
            self.events.append(("needs_question", q.model_dump(mode="json")))
        return captured

    def _second_candidates(self) -> dict[str, Candidate]:
        """The model's quotes, parsed by the same rules. Bad quotes are thrown away."""
        kept: dict[str, Candidate] = {}
        for field, quote in (self.second.quotes if self.second else {}).items():
            if not self.pack.has(field) or self.pack.field(field).type == "photo":
                continue
            if not extract.quote_in(self.turn.text, quote):
                self._reject_quote(field, quote)
                continue
            parsed = extract.extract(quote, self.pack, [field]).candidates
            kept.update({c.field: c for c in parsed if c.field == field})
        return kept

    def _reject_quote(self, field: str, quote: str) -> None:
        self.events.append(("quote_rejected", {"field": field, "quote": quote}))
        if field not in self.session.facts:
            self.session.questions[field] = Question(field=field, kind="quote_missing", quote=quote)

    def _capture(
        self, c: Candidate, second: Candidate | None, fixing: bool, model_only: bool = False
    ) -> None:
        fact = self.session.fact(c.field)
        if fixing:
            fact.drop("Corrected by the worker")
        for old in c.corrected_from:
            self._note_corrected(c, old)
        seen = self._observe(c, c.value)
        if model_only:
            seen.second_reading = "model_only"
        elif second:
            seen.second_reading = "agrees" if assess.same(second.value, c.value) else "differs"
        _record(self.session, c.field, seen, self.events)

    def _note_corrected(self, c: Candidate, old: Value) -> None:
        """Keeps the value the worker took back, so the trail shows the correction."""
        seen = self._observe(c, old)
        seen.active, seen.dropped = False, "Corrected by the worker in the same sentence"
        self.session.fact(c.field).observations.append(seen)
        self.events.append(("value_corrected", {"field": c.field, "from": old, "to": c.value}))

    def _observe(self, c: Candidate, value: Value) -> Observation:
        kind: Literal["audio", "text", "form"] = {
            "voice": "audio",
            "typed": "text",
            "form": "form",
        }[self.turn.source]  # type: ignore[assignment]
        start, end, confidence = _timing(self.turn, c)
        evidence = Evidence(type=kind, ref_id=self.turn.id, quote=c.quote, t_start=start, t_end=end)
        quality = self.turn.quality
        return Observation(
            value=value,
            unit=c.unit,
            said=c.quote,
            source=self.turn.source,
            evidence=evidence,
            hedged=c.hedged,
            unit_assumed=c.unit_assumed,
            confidence=confidence,
            audio_ok=quality is None or quality.verdict in ("good", "unknown"),
        )

    def _reply(self, found: Extraction, captured: list[str]) -> Reply:
        if captured:
            return Reply(kind="captured", text=bi("Got it.", "लिख लिया।"))
        if found.says_unknown:
            return Reply(kind="info", text=msg.REPEAT["unknown_value"])
        if found.questions:
            q = found.questions[0]
            text = msg.about(msg.QUESTIONS[q.kind], self.pack.field(q.field))
            return Reply(kind="repeat", text=text)
        quality = self.turn.quality
        bad_audio = quality is not None and quality.verdict in ("noisy", "clipped")
        key = quality.verdict if quality and bad_audio else "nothing_found"
        return Reply(kind="repeat", text=msg.REPEAT[key])


def _timing(turn: Turn, c: Candidate) -> tuple[float | None, float | None, float | None]:
    """Finds the audio segments that contain a quote. Times are only as fine as the segments."""
    position, hits = 0, []
    for s in turn.segments:
        words = normalize(s.text)
        at = turn.text.find(words, position)
        if at < 0:
            continue
        position = at + len(words)
        if at < c.end and position > c.start:
            hits.append(s)
    if not hits:
        return None, None, turn.confidence
    return hits[0].start, hits[-1].end, min(s.conf for s in hits)
