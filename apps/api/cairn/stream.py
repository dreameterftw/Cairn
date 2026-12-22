"""Server-sent events for one recording: transcript parts first, then the updated record."""

import json
import logging
from collections.abc import Callable, Iterator
from queue import Queue
from threading import Thread

from pydantic import BaseModel

from cairn.asr import AsrUnavailable, OnPart
from cairn.service import NotAllowed
from cairn.store import SessionMissing

log = logging.getLogger(__name__)


def _event(name: str, data: str) -> str:
    return f"event: {name}\ndata: {data}\n\n"


def _error(status: int, message: str) -> str:
    return _event("failed", json.dumps({"status": status, "detail": message}))


def _failure(err: Exception) -> str:
    match err:
        case AsrUnavailable():
            return _error(503, str(err))
        case NotAllowed():
            return _error(409, str(err))
        case SessionMissing():
            return _error(404, "We could not find that record")
        case _:
            log.error("A recording could not be processed", exc_info=err)
            return _error(500, "Something went wrong. Please try again.")


def as_events(work: Callable[[OnPart], BaseModel]) -> Iterator[str]:
    """Runs the work in a thread. It finishes and saves even if the phone disconnects."""
    messages: Queue[str | None] = Queue()

    def run() -> None:
        try:
            view = work(lambda text: messages.put(_event("part", json.dumps({"text": text}))))
            messages.put(_event("session", view.model_dump_json()))
        except Exception as err:
            messages.put(_failure(err))
        finally:
            messages.put(None)

    Thread(target=run, daemon=True).start()
    while (message := messages.get()) is not None:
        yield message
