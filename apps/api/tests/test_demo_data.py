import json
from pathlib import Path

from api import FIXTURES, Worker
from fastapi.testclient import TestClient

from cairn.config import Settings
from cairn.main import create_app


def test_seeded_records_are_synthetic_varied_and_added_once(tmp_path: Path):
    settings = Settings(data_dir=tmp_path, asr_provider="mock", seed_demo=True)
    client = TestClient(create_app(settings))
    queue = client.get("/review/queue").json()
    assert len(queue) >= 8 and all(i["synthetic"] for i in queue)
    assert {i["status"] for i in queue} == {
        "SUBMITTED", "RETURNED", "IN_PROGRESS", "ACCEPTED_FOR_RECORD",
    }  # fmt: skip
    assert len({i["record_status"] for i in queue}) == 4
    assert queue[0]["urgent"]
    for item in queue:
        assert client.get(f"/audit/{item['id']}/verify").json()["intact"]
        assert sum(item["trust"].values()) > 0
    assert client.get("/review/insights").json()["median_review_minutes"] is not None
    again = TestClient(create_app(settings))
    assert len(again.get("/review/queue").json()) == len(queue)


def test_altering_a_copy_breaks_the_chain_but_not_the_record(client: TestClient):
    worker = Worker(client, synthetic=True)
    worker.say("length 12 meter")
    path = f"/audit/{worker.view['id']}/verify"
    broken = client.get(path, params={"alter": 2}).json()
    assert not broken["intact"] and broken["broken_at"] == 2
    assert client.get(path).json()["intact"]
    assert client.get(path, params={"alter": 99}).status_code == 409
    real = Worker(client)
    refused = client.get(f"/audit/{real.view['id']}/verify", params={"alter": 1})
    assert refused.status_code == 409


def _events(text: str) -> list[tuple[str, dict]]:
    blocks = [b.split("\n", 1) for b in text.strip().split("\n\n")]
    return [(name[7:], json.loads(data[6:])) for name, data in blocks]


def test_streamed_recording_sends_words_then_the_record(client: TestClient):
    worker = Worker(client, synthetic=True, lang="hinglish")
    audio = {"audio": ("a.wav", (FIXTURES / "audio" / "noisy_hinglish.wav").read_bytes())}
    data = {"focus": ["length", "width", "depth"]}
    got = _events(client.post(f"{worker.path}/turn/stream", files=audio, data=data).text)
    assert [name for name, _ in got] == ["part", "part", "part", "session"]
    heard = " ".join(body["text"] for _, body in got[:-1])
    assert heard == got[-1][1]["turns"][-1]["text"]


def test_streamed_recording_reports_missing_speech_recognition(client: TestClient):
    worker = Worker(client)
    unknown = (FIXTURES / "audio" / "noisy_hinglish.wav").read_bytes() + b"\0\0"
    audio = {"audio": ("a.wav", unknown)}
    got = _events(client.post(f"{worker.path}/turn/stream", files=audio).text)
    assert got[0][0] == "failed" and got[0][1]["status"] == 503
