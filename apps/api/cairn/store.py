"""SQLite persistence. Session changes and their audit events are saved together."""

import json
from pathlib import Path

from sqlalchemy import Engine, String, Text, UniqueConstraint, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column
from sqlalchemy.orm import Session as Db

from cairn.audit import Event, canonical, digest, seal
from cairn.models import Session, now


class Base(DeclarativeBase):
    pass


class SessionRow(Base):
    __tablename__ = "sessions"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    status: Mapped[str] = mapped_column(String(32), index=True)
    pack_source: Mapped[str] = mapped_column(Text)
    document: Mapped[str] = mapped_column(Text)


class EventRow(Base):
    __tablename__ = "events"
    __table_args__ = (UniqueConstraint("session_id", "seq"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[str] = mapped_column(String(64), index=True)
    seq: Mapped[int]
    at: Mapped[str] = mapped_column(String(40))
    type: Mapped[str] = mapped_column(String(40))
    payload: Mapped[str] = mapped_column(Text)
    prev_hash: Mapped[str] = mapped_column(String(64))
    hash: Mapped[str] = mapped_column(String(64))


class PhotoRow(Base):
    """Fingerprints of accepted photos, used to spot reuse in other records."""

    __tablename__ = "photo_fingerprints"
    photo_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    session_id: Mapped[str] = mapped_column(String(64), index=True)
    phash: Mapped[str] = mapped_column(String(32))


class PackRow(Base):
    __tablename__ = "imported_packs"
    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    source: Mapped[str] = mapped_column(Text)


class SessionMissing(Exception):
    pass


NewEvent = tuple[str, dict]


def recorded_content(session: Session) -> dict:
    """The part of a session that is evidence, covered by the fingerprint."""
    keep = {"facts", "photos", "tickets", "status", "comments", "turns"}
    return session.model_dump(mode="json", include=keep)


def state_digest(session: Session) -> str:
    """Fingerprint of the recorded content, stored in every event."""
    return digest(recorded_content(session))


def _event(row: EventRow) -> Event:
    return Event(
        session_id=row.session_id,
        seq=row.seq,
        at=row.at,
        type=row.type,
        payload=json.loads(row.payload),
        prev_hash=row.prev_hash,
        hash=row.hash,
    )


class Store:
    def __init__(self, folder: Path):
        self.photos, self.audio = folder / "photos", folder / "audio"
        for path in (self.photos, self.audio):
            path.mkdir(parents=True, exist_ok=True)
        self.engine: Engine = create_engine(
            f"sqlite:///{(folder / 'cairn.db').as_posix()}",
            connect_args={"check_same_thread": False, "timeout": 15},
        )
        Base.metadata.create_all(self.engine)

    def create(self, session: Session, pack_source: str, events: list[NewEvent]) -> None:
        with Db(self.engine) as db, db.begin():
            db.add(
                SessionRow(
                    id=session.id, status=session.status, pack_source=pack_source, document=""
                )
            )
            db.flush()
            self._write(db, session, events)

    def save(self, session: Session, events: list[NewEvent]) -> None:
        if not events:
            raise ValueError("Every change needs an audit event")
        with Db(self.engine) as db, db.begin():
            self._write(db, session, events)

    def _write(self, db: Db, session: Session, events: list[NewEvent]) -> None:
        session.updated_at = now()
        row = db.get(SessionRow, session.id)
        if row is None:
            raise SessionMissing(session.id)
        row.status, row.document = session.status, session.model_dump_json()
        last = db.scalars(
            select(EventRow).where(EventRow.session_id == session.id).order_by(EventRow.seq.desc())
        ).first()
        previous = _event(last) if last else None
        for kind, payload in events:
            body = {**payload, "state": state_digest(session)}
            previous = seal(previous, session.id, session.updated_at, kind, body)
            fields = previous.model_dump(exclude={"payload"})
            db.add(EventRow(**fields, payload=canonical(previous.payload)))

    def load(self, session_id: str) -> tuple[Session, str]:
        with Db(self.engine) as db:
            row = db.get(SessionRow, session_id)
            if row is None:
                raise SessionMissing(session_id)
            return Session.model_validate_json(row.document), row.pack_source

    def list_sessions(self) -> list[tuple[Session, str]]:
        with Db(self.engine) as db:
            rows = db.scalars(select(SessionRow)).all()
            return [(Session.model_validate_json(r.document), r.pack_source) for r in rows]

    def events(self, session_id: str) -> list[Event]:
        with Db(self.engine) as db:
            rows = db.scalars(
                select(EventRow).where(EventRow.session_id == session_id).order_by(EventRow.seq)
            )
            return [_event(r) for r in rows]

    def add_fingerprint(self, photo_id: str, session_id: str, phash: str) -> None:
        with Db(self.engine) as db, db.begin():
            db.merge(PhotoRow(photo_id=photo_id, session_id=session_id, phash=phash))

    def fingerprints_elsewhere(self, session_id: str) -> list[str]:
        with Db(self.engine) as db:
            query = select(PhotoRow.phash).where(PhotoRow.session_id != session_id)
            return list(db.scalars(query))

    def save_pack(self, pack_id: str, source: str) -> None:
        with Db(self.engine) as db, db.begin():
            db.merge(PackRow(id=pack_id, source=source))

    def imported_packs(self) -> dict[str, str]:
        with Db(self.engine) as db:
            return {r.id: r.source for r in db.scalars(select(PackRow))}
