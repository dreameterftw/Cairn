"""Packs one record into a file that can be checked without this server."""

import io
import json
import zipfile
from typing import Any

from cairn.audit import Event
from cairn.models import Session
from cairn.store import Store, recorded_content

README = """This file holds one Cairn record: what was recorded, every audit event and the photos.

To check it offline, get tools/verify_proof.py from the Cairn repository (not from whoever
sent you this file) and run:

    python verify_proof.py this-file.zip --code CODE_PRINTED_ON_THE_REPORT

Without the printed code, the check shows only that the file agrees with itself.
"""


def _pretty(data: Any) -> str:
    return json.dumps(data, ensure_ascii=False, indent=2)


def build_proof(session: Session, pack_source: str, events: list[Event], store: Store) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("README.txt", README)
        z.writestr("record.json", _pretty(recorded_content(session)))
        z.writestr("events.json", _pretty([e.model_dump() for e in events]))
        z.writestr("pack.yaml", pack_source)
        for photo in session.photos:
            path = store.photos / photo.id
            if photo.accepted and path.exists():
                z.write(path, f"photos/{photo.id}.jpg")
    return buffer.getvalue()
