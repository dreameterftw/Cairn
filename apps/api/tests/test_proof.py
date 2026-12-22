import io
import json
import subprocess
import sys
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from cairn.config import REPO_ROOT
from tests.api import Worker

VERIFIER = REPO_ROOT / "tools" / "verify_proof.py"


def verify(path: Path, *args: str) -> tuple[int, str]:
    done = subprocess.run(
        [sys.executable, str(VERIFIER), str(path), *args], capture_output=True, text=True
    )
    return done.returncode, done.stdout


def rewrite(source: bytes, target: Path, name: str, content: bytes) -> None:
    with zipfile.ZipFile(io.BytesIO(source)) as old, zipfile.ZipFile(target, "w") as new:
        for item in old.namelist():
            new.writestr(item, content if item == name else old.read(item))


@pytest.fixture
def proof(client: TestClient) -> tuple[Worker, bytes]:
    worker = Worker(client, synthetic=True)
    worker.complete()
    response = client.get(f"{worker.path}/proof")
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/zip"
    return worker, response.content


def test_untouched_file_passes(proof: tuple[Worker, bytes], tmp_path: Path):
    worker, content = proof
    path = tmp_path / "proof.zip"
    path.write_bytes(content)
    code, output = verify(path, "--code", worker.view["audit_head"])
    assert code == 0 and "printed code matches" in output
    assert verify(path, "--code", "0" * 64)[0] == 1


def test_any_edit_is_noticed(proof: tuple[Worker, bytes], tmp_path: Path):
    _, content = proof
    path = tmp_path / "edited.zip"
    with zipfile.ZipFile(io.BytesIO(content)) as z:
        record = json.loads(z.read("record.json"))
        events = json.loads(z.read("events.json"))
        photo = next(n for n in z.namelist() if n.startswith("photos/"))
    record["facts"]["length"]["value"] = 99
    events[2]["at"] = "2020-01-01T00:00:00+00:00"
    for name, data, message in (
        ("record.json", json.dumps(record).encode(), "does not match its last event"),
        ("events.json", json.dumps(events).encode(), "Event 3"),
        (photo, b"another picture", "was changed"),
        ("events.json", b"[]", "no events"),
        ("record.json", b"not json", "not a readable"),
    ):
        rewrite(content, path, name, data)
        code, output = verify(path)
        assert code == 1 and message in output
