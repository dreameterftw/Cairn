"""What the records show across many visits: what goes missing, and what was caught on site."""

import csv
import io
from collections import Counter
from datetime import datetime
from statistics import median

from pydantic import BaseModel

from cairn import assess
from cairn.audit import Event
from cairn.models import FactView, Session
from cairn.pack import Bilingual, Pack
from cairn.service import parse_pack
from cairn.store import Store

CAUGHT = {
    "needs_question",
    "value_corrected",
    "rejected_by_worker",
    "quote_rejected",
    "audio_unusable",
}
UNSENT = {"IN_PROGRESS"}


class FieldInsight(BaseModel):
    field: str
    label: Bilingual
    missing: int
    """Required, but empty in a record that was sent."""
    questioned: int
    """Times Cairn had to ask again."""
    corrected: int


class PackInsight(BaseModel):
    pack_id: str
    title: Bilingual
    records: int
    sent: int
    sent_back: int
    complete: int
    caught_on_site: int
    median_minutes: float | None
    fields: list[FieldInsight]


class Insights(BaseModel):
    packs: list[PackInsight]
    expert_questions: dict[str, int]
    urgent: int
    median_answer_minutes: float | None
    median_review_minutes: float | None
    """From sending a record to the reviewer's decision."""


def _minutes(start: str, end: str) -> float:
    return (datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds() / 60


def _middle(values: list[float]) -> float | None:
    return round(median(values), 1) if values else None


class _Tally:
    def __init__(self, pack: Pack):
        self.pack = pack
        self.records = self.sent = self.sent_back = self.complete = self.caught = 0
        self.minutes: list[float] = []
        self.missing: Counter[str] = Counter()
        self.questioned: Counter[str] = Counter()
        self.corrected: Counter[str] = Counter()

    def add(self, session: Session, pack: Pack, store: Store) -> None:
        self.records += 1
        sent_at, returned = None, False
        for event in store.events(session.id):
            field = event.payload.get("field", "")
            rejected_photo = event.type == "photo" and not event.payload.get("accepted", True)
            self.caught += event.type in CAUGHT or rejected_photo
            self.questioned[field] += event.type == "needs_question"
            self.corrected[field] += event.type in ("value_corrected", "rejected_by_worker")
            returned = returned or event.type == "returned"
            if event.type == "submitted" and sent_at is None:
                sent_at = event.at
        self.sent_back += returned
        if sent_at:
            self.minutes.append(_minutes(session.created_at, sent_at))
        if session.status in UNSENT:
            return
        self.sent += 1
        self.complete += (
            assess.record_status(session, assess.all_issues(session, pack)) == "complete"
        )
        empty = [f for f in assess.fact_views(session, pack) if f.required and f.value is None]
        self.missing.update(f.field for f in empty)

    def report(self) -> PackInsight:
        fields = [
            FieldInsight(
                field=f.key,
                label=f.label,
                missing=self.missing[f.key],
                questioned=self.questioned[f.key],
                corrected=self.corrected[f.key],
            )
            for f in self.pack.fields
        ]
        fields.sort(key=lambda f: -(f.missing + f.questioned + f.corrected))
        return PackInsight(
            pack_id=self.pack.id,
            title=self.pack.title,
            records=self.records,
            sent=self.sent,
            sent_back=self.sent_back,
            complete=self.complete,
            caught_on_site=self.caught,
            median_minutes=_middle(self.minutes),
            fields=[f for f in fields if f.missing or f.questioned or f.corrected],
        )


def _review_times(events: list[Event]) -> list[float]:
    times, sent_at = [], None
    for event in events:
        if event.type == "submitted":
            sent_at = event.at
        elif event.type in ("returned", "accepted_for_record") and sent_at:
            times.append(_minutes(sent_at, event.at))
            sent_at = None
    return times


def build_insights(store: Store, include_demo: bool) -> Insights:
    tallies: dict[str, _Tally] = {}
    tickets = []
    review_times: list[float] = []
    for session, source in store.list_sessions():
        if session.synthetic and not include_demo:
            continue
        pack = parse_pack(source)
        tallies.setdefault(pack.id, _Tally(pack)).add(session, pack, store)
        tickets += session.tickets
        review_times += _review_times(store.events(session.id))
    return Insights(
        median_review_minutes=_middle(review_times),
        packs=[t.report() for t in sorted(tallies.values(), key=lambda t: -t.records)],
        expert_questions=dict(Counter(t.category for t in tickets).most_common()),
        urgent=sum(t.urgent for t in tickets),
        median_answer_minutes=_middle(
            [_minutes(t.at, t.resolved_at) for t in tickets if t.resolved_at]
        ),
    )


def _cell(value: object) -> object:
    """A leading = + - @ would run as a formula when a spreadsheet opens the file."""
    unsafe = isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r")
    return f"'{value}" if unsafe else value


def _shown(fact: FactView) -> object:
    if fact.value is None:
        return ""
    return fact.display.en if fact.display and isinstance(fact.value, bool | str) else fact.value


def build_csv(store: Store, pack_id: str, include_demo: bool) -> str:
    """One row per record of a task. Every value sits beside its trust, so none looks more certain than it is."""
    rows: list[dict[str, object]] = []
    columns: dict[str, None] = {}
    for session, source in store.list_sessions():
        if session.pack_id != pack_id or (session.synthetic and not include_demo):
            continue
        pack = parse_pack(source)
        issues = assess.all_issues(session, pack)
        row: dict[str, object] = {
            "Record": session.id,
            "Synthetic demo": "yes" if session.synthetic else "no",
            "Started (UTC)": session.created_at,
            "Sent (UTC)": session.submitted_at or "",
            "Stage": session.status.replace("_", " ").lower(),
            "Record status": assess.record_status(session, issues).replace("_", " "),
            "Open items": len(issues),
            "Open expert questions": len(session.open_tickets),
        }
        for fact in assess.fact_views(session, pack):
            name = f"{fact.label.en} ({fact.unit})" if fact.unit else fact.label.en
            row[name] = _shown(fact)
            row[f"{name}: trust"] = fact.trust.replace("_", " ")
        rows.append({k: _cell(v) for k, v in row.items()})
        columns.update(dict.fromkeys(row))
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=list(columns))
    writer.writeheader()
    writer.writerows(rows)
    return (
        "\ufeff" + out.getvalue()
    )  # the mark tells Excel the file is UTF-8, so Hindi shows correctly
