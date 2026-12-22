"""Reviewer use cases: queue, decisions and escalations."""

from collections import Counter
from typing import Literal

from pydantic import BaseModel

from cairn import assess
from cairn.models import Comment, RecordStatus, Session, SessionStatus, Ticket, Trust, now
from cairn.pack import Bilingual, Pack
from cairn.service import CairnService, NotAllowed, SessionView, parse_pack
from cairn.store import NewEvent


class QueueItem(BaseModel):
    id: str
    title: Bilingual
    status: SessionStatus
    record_status: RecordStatus
    synthetic: bool
    created_at: str
    submitted_at: str | None
    blockers: int
    warnings: int
    open_tickets: int
    urgent: bool
    top_issue: Bilingual | None
    changed_fields: int
    trust: dict[Trust, int]


class EscalationItem(BaseModel):
    session_id: str
    title: Bilingual
    synthetic: bool
    ticket: Ticket


class Decision(BaseModel):
    action: Literal["accept", "return", "comment", "resolve_escalation"]
    note: str = ""
    fields: list[str] = []
    ticket_id: str | None = None
    answered_by: str | None = None


ORDER = {"needs_expert_review": 0, "inconsistent": 1, "incomplete": 2, "complete": 3}


class Reviews:
    def __init__(self, service: CairnService):
        self.service, self.store = service, service.store

    def queue(self) -> list[QueueItem]:
        items = [self._item(s, parse_pack(source)) for s, source in self.store.list_sessions()]
        waiting = {"SUBMITTED": 0, "RETURNED": 1, "IN_PROGRESS": 2, "ACCEPTED_FOR_RECORD": 3}
        return sorted(
            items,
            key=lambda i: (
                not i.urgent,
                waiting[i.status],
                ORDER[i.record_status],
                -i.blockers,
                i.created_at,
            ),
        )

    def _item(self, session: Session, pack: Pack) -> QueueItem:
        issues = assess.all_issues(session, pack)
        facts = assess.fact_views(session, pack)
        return QueueItem(
            id=session.id,
            title=pack.title,
            status=session.status,
            record_status=assess.record_status(session, issues),
            synthetic=session.synthetic,
            created_at=session.created_at,
            submitted_at=session.submitted_at,
            blockers=sum(i.severity == "blocker" for i in issues),
            warnings=sum(i.severity == "warning" for i in issues),
            open_tickets=len(session.open_tickets),
            urgent=any(t.urgent for t in session.open_tickets),
            top_issue=issues[0].message if issues else None,
            changed_fields=sum(f.changed_since_return for f in facts),
            trust=dict(Counter(f.trust for f in facts if f.required or f.value is not None)),
        )

    def escalations(self) -> list[EscalationItem]:
        found = [
            EscalationItem(
                session_id=s.id, title=parse_pack(source).title, synthetic=s.synthetic, ticket=t
            )
            for s, source in self.store.list_sessions()
            for t in s.tickets
        ]
        return sorted(
            found, key=lambda e: (e.ticket.status != "open", not e.ticket.urgent, e.ticket.at)
        )

    def decide(self, session_id: str, decision: Decision) -> SessionView:
        actions = {
            "accept": self._accept,
            "return": self._return,
            "comment": self._comment,
            "resolve_escalation": self._resolve,
        }
        with self.service.lock:
            session, source = self.store.load(session_id)
            events = actions[decision.action](session, parse_pack(source), decision)
            self.store.save(session, events)
            return self.service.view(session_id)

    def _accept(self, session: Session, pack: Pack, d: Decision) -> list[NewEvent]:
        _must_be_submitted(session)
        if session.open_tickets:
            raise NotAllowed("Resolve the open expert question first")
        status = assess.record_status(session, assess.all_issues(session, pack))
        if status != "complete" and not d.note.strip():
            raise NotAllowed("This record has open items. Add a note saying why you are filing it")
        session.status, session.decision_note = "ACCEPTED_FOR_RECORD", d.note.strip() or None
        return [("accepted_for_record", {"record_status": status, "note": d.note.strip()})]

    def _return(self, session: Session, pack: Pack, d: Decision) -> list[NewEvent]:
        _must_be_submitted(session)
        if not d.note.strip():
            raise NotAllowed("Tell the worker what to fix")
        if any(not pack.has(f) for f in d.fields):
            raise NotAllowed("This task has no such item")
        session.values_at_return = {f.field: f.value for f in assess.fact_views(session, pack)}
        session.status, session.returned_fields = "RETURNED", d.fields
        for key in d.fields:
            session.fact(key).confirmed = False
        session.comments.append(Comment(author="reviewer", text=d.note.strip(), fields=d.fields))
        return [("returned", {"note": d.note.strip(), "fields": d.fields})]

    def _comment(self, session: Session, pack: Pack, d: Decision) -> list[NewEvent]:
        if not d.note.strip():
            raise NotAllowed("Write a comment first")
        session.comments.append(Comment(author="reviewer", text=d.note.strip(), fields=d.fields))
        return [("comment", {"note": d.note.strip(), "fields": d.fields})]

    def _resolve(self, session: Session, pack: Pack, d: Decision) -> list[NewEvent]:
        ticket = next((t for t in session.open_tickets if t.id == d.ticket_id), None)
        if ticket is None:
            raise NotAllowed("That question is not open")
        if not d.note.strip() or not (d.answered_by or "").strip():
            raise NotAllowed("Add the answer and the role of the person who gave it")
        ticket.status, ticket.resolved_at = "resolved", now()
        ticket.answer, ticket.answered_by = d.note.strip(), (d.answered_by or "").strip()
        payload = {"ticket": ticket.id, "answer": ticket.answer, "answered_by": ticket.answered_by}
        return [("escalation_resolved", payload)]


def _must_be_submitted(session: Session) -> None:
    if session.status != "SUBMITTED":
        raise NotAllowed("Only a submitted record can be decided")
