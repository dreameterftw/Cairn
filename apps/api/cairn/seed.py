"""Fills an empty server with labelled synthetic records, made through the normal service calls."""

from pathlib import Path
from typing import Any

import yaml

from cairn.review import Decision, Reviews
from cairn.service import CairnService

FIXTURES = Path(__file__).parent / "fixtures"


def _perform(
    service: CairnService, reviews: Reviews, session_id: str, step: dict[str, Any]
) -> None:
    focus = step.get("focus", [])
    match step["do"]:
        case "audio":
            audio = (FIXTURES / "audio" / step["file"]).read_bytes()
            service.hear(session_id, audio, focus, False, None)
        case "text":
            service.say(session_id, step["text"], focus, step.get("replace", False), None)
        case "photo":
            photo = (FIXTURES / "photos" / step["file"]).read_bytes()
            service.add_photo(session_id, step["field"], photo, None)
        case "form":
            service.add_form(session_id, step["values"], None)
        case "confirm":
            service.confirm(session_id, step["fields"], "yes", None, None)
        case "skip":
            service.cannot_provide(session_id, step["field"], step["reason"])
        case "ask":
            service.ask(session_id, step["question"], None, step.get("urgent", False))
        case "submit":
            service.submit(session_id, acknowledge_gaps=True)
        case "review":
            reviews.decide(session_id, _decision(service, session_id, step))
        case other:
            raise ValueError(f"Unknown seed step: {other}")


def _decision(service: CairnService, session_id: str, step: dict[str, Any]) -> Decision:
    fields: dict[str, Any] = {
        k: step[k] for k in ("action", "note", "fields", "answered_by") if k in step
    }
    if step["action"] == "resolve_escalation":
        fields["ticket_id"] = next(
            t.id for t in service.view(session_id).tickets if t.status == "open"
        )
    return Decision(**fields)


def seed_demo(service: CairnService, reviews: Reviews) -> int:
    """Adds the demo records once. A server that already has records is left alone."""
    if service.store.list_sessions():
        return 0
    records = yaml.safe_load((FIXTURES / "seed.yaml").read_text(encoding="utf-8"))
    for record in records:
        view = service.start(record["pack"], record["lang"], keep_audio=True, synthetic=True)
        for step in record["steps"]:
            _perform(service, reviews, view.id, step)
    return len(records)
