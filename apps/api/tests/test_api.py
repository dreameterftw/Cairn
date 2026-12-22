import io
import re
import sqlite3
from dataclasses import replace
from datetime import datetime, timedelta

import pytest
from api import FIXTURES, Worker
from fastapi.testclient import TestClient
from PIL import Image

from cairn import llm, ocr
from cairn.config import REPO_ROOT, Settings
from cairn.main import create_app


@pytest.fixture(autouse=True)
def no_ocr(monkeypatch: pytest.MonkeyPatch):
    """OCR is optional, so these tests do not depend on it being installed."""
    monkeypatch.setattr(ocr, "read_text", lambda _: None)


@pytest.fixture
def worker(client: TestClient) -> Worker:
    return Worker(client)


def decide(client: TestClient, worker: Worker, status: int = 200, **body):
    response = client.post(f"/review/{worker.view['id']}/decision", json=body)
    assert response.status_code == status, response.text
    if status == 200:
        worker.view = response.json()
    return response.json()


def test_health_and_docs(client: TestClient):
    assert client.get("/health").json()["asr"] == "mock"
    assert client.get("/docs").status_code == 200


# Guided flow


def test_full_record_reaches_complete_and_can_be_filed(client: TestClient, worker: Worker):
    worker.complete()
    assert worker.view["prompt"]["kind"] == "done", worker.view["prompt"]
    assert worker.view["record_status"] == "complete"
    assert all(s["status"] == "COMPLETE" for s in worker.view["steps"])
    worker.post("submit")
    decide(client, worker, action="accept")
    assert worker.view["status"] == "ACCEPTED_FOR_RECORD"


def test_every_number_is_read_back(worker: Worker):
    worker.say("grid B4")
    worker.say("12 by 3 by 0.2 meter", focus=["length", "width", "depth"])
    worker.photo("formwork_photo", "formwork.jpg")
    worker.photo("rebar_photo", "rebar.jpg")
    prompt = worker.view["prompt"]
    assert prompt["kind"] == "confirm"
    assert prompt["text"]["en"] == "I heard length 12 m, width 3 m, depth 0.2 m. Correct?"
    worker.say("haan sahi hai")
    assert worker.fact("depth")["trust"] == "verified"


def test_saying_no_removes_the_value_but_keeps_history(worker: Worker):
    worker.say("length 12 meter")
    worker.post("confirm", fields=["length"], action="no")
    fact = worker.fact("length")
    assert fact["value"] is None
    assert fact["history"][0]["value"] == 12
    assert not fact["history"][0]["active"]


def test_correction_replaces_and_plain_repeat_conflicts(worker: Worker):
    worker.say("length 12 meter")
    worker.say("nahi, length 14 meter")
    assert worker.fact("length")["value"] == 14
    worker.say("length 15 meter")
    assert worker.fact("length")["value"] is None
    assert worker.fact("length")["options"] == [14, 15]
    assert "conflict" in worker.codes()


def test_fix_button_replaces_the_old_value(worker: Worker):
    worker.say("length 12 meter")
    worker.say("15 meter", focus=["length"], replace=True)
    assert worker.fact("length")["value"] == 15


def test_sound_alike_is_offered_and_the_tap_is_evidence(client: TestClient):
    worker = Worker(client, synthetic=True, lang="hi")
    worker.play("hindi_crew.wav", focus=["crew_count"])
    assert 50 in worker.fact("crew_count")["options"]
    worker.post("confirm", fields=["crew_count"], action="choose", value=50)
    fact = worker.fact("crew_count")
    assert (fact["value"], fact["trust"]) == (50, "verified")
    assert fact["evidence"][0]["quote"] == "50"
    worker.post("confirm", status=409, fields=["crew_count"], action="choose", value=99)


def test_cannot_provide_stays_visible(worker: Worker):
    worker.post("skip", field="depth", reason="Area flooded")
    assert worker.fact("depth")["cannot_provide"] == "Area flooded"
    assert worker.view["record_status"] == "incomplete"
    worker.say("depth 0.2 meter")
    assert worker.fact("depth")["cannot_provide"] is None


def test_conditional_requirement(client: TestClient):
    worker = Worker(client, "ac_service_visit")
    worker.say("filter saaf kiya, leak nahi hai")
    assert not worker.fact("leak_photo")["required"]
    worker.say("leak dikha hai", focus=["leak_seen"], replace=True)
    assert worker.fact("leak_photo")["required"]


# Evidence rules


def test_voice_evidence_has_quote_and_time(client: TestClient):
    worker = Worker(client, synthetic=True)
    worker.play("noisy_hinglish.wav", focus=["length", "width", "depth"])
    evidence = worker.fact("width")["evidence"][0]
    assert evidence["quote"] == "width teen meter"
    assert (evidence["t_start"], evidence["t_end"]) == (2.1, 4.0)
    assert evidence["quote"] in worker.view["turns"][0]["text"]


def test_mock_never_invents_text_for_a_real_recording(client: TestClient, worker: Worker):
    clip = (FIXTURES / "audio" / "hindi_crew.wav").read_bytes() + b"\0\0"
    response = client.post(f"{worker.path}/turn", files={"audio": ("a.wav", clip)})
    assert response.status_code == 503
    assert client.get(worker.path).json()["turns"] == []


def test_audio_is_deleted_unless_kept(client: TestClient, settings: Settings):
    private = Worker(client, synthetic=True)
    private.play("hindi_crew.wav")
    turn = private.view["turns"][0]["id"]
    assert client.get(f"{private.path}/audio/{turn}").status_code == 404
    assert list((settings.data_dir / "audio").iterdir()) == []

    kept = Worker(client, synthetic=True, keep_audio=True)
    kept.play("hindi_crew.wav")
    turn = kept.view["turns"][0]["id"]
    assert client.get(f"{kept.path}/audio/{turn}").status_code == 200


def test_model_quote_that_was_not_said_is_rejected(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
):
    config = replace(settings, llm_base_url="http://model", llm_model="m")
    said = llm.SecondReading({"depth": "depth 0.5 meter", "length": "length 12 meter"}, "safety")
    monkeypatch.setattr(llm, "read", lambda *_: said)
    client = TestClient(create_app(config))
    worker = Worker(client)
    worker.say("length 12 meter")
    assert worker.fact("depth")["value"] is None
    assert worker.fact("length")["history"][0]["second_reading"] == "agrees"
    events = client.get(f"/audit/{worker.view['id']}").json()["events"]
    assert "quote_rejected" in [e["type"] for e in events]
    assert len(worker.view["tickets"]) == 1  # the model can add an escalation


def test_value_found_only_by_the_model_needs_confirmation(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
):
    config = replace(settings, llm_base_url="http://model", llm_model="m")
    monkeypatch.setattr(llm, "read", lambda *_: llm.SecondReading({"length": "12 meter"}, None))
    worker = Worker(TestClient(create_app(config)))
    worker.say("is hisse ka naap 12 meter")
    assert worker.fact("length")["trust"] == "needs_confirmation"
    assert "model_only" in worker.fact("length")["reason_codes"]


# Photos


def jpeg(name: str, taken: datetime | None = None, size: tuple[int, int] | None = None) -> bytes:
    image = Image.open(FIXTURES / "photos" / name)
    if size:
        image = image.resize(size)
    exif = Image.Exif()
    if taken:
        exif.get_ifd(0x8769)[0x9003] = taken.strftime("%Y:%m:%d %H:%M:%S")
    out = io.BytesIO()
    image.save(out, "JPEG", exif=exif)
    return out.getvalue()


def test_photo_checks(worker: Worker):
    small = worker.photo("formwork_photo", jpeg("formwork.jpg", size=(300, 200)))
    assert small["reply"]["kind"] == "photo_rejected"
    dark = Image.new("RGB", (800, 800), (5, 5, 5))
    out = io.BytesIO()
    dark.save(out, "JPEG")
    assert "too_dark" in worker.photo("formwork_photo", out.getvalue())["photos"][-1]["problems"]
    old = worker.photo("formwork_photo", jpeg("formwork.jpg", datetime.now() - timedelta(days=9)))
    assert old["photos"][-1]["problems"] == ["old"]
    fresh = worker.photo("formwork_photo", jpeg("formwork.jpg", datetime.now()))
    assert fresh["photos"][-1]["problems"] == []
    worker.photo("formwork_photo", b"not a photo", status=422)


def test_photo_reused_from_another_record(client: TestClient, worker: Worker):
    worker.photo("rebar_photo", "rebar.jpg")
    other = Worker(client)
    other.photo("rebar_photo", "rebar.jpg")
    assert "used_in_other_record" in other.codes()


def test_ocr_reading_that_disagrees_is_a_conflict(worker: Worker, monkeypatch: pytest.MonkeyPatch):
    line = ocr.OcrLine(text="120 mm", conf=0.93, region=[0.1, 0.1, 0.3, 0.1])
    monkeypatch.setattr(ocr, "read_text", lambda _: [line])
    worker.say("slump 150 mm")
    worker.photo("slump", "slump.jpg")
    assert worker.fact("slump")["options"] == [150, 120]
    assert worker.view["record_status"] == "inconsistent"


# Submission and review


def test_gaps_can_be_sent_only_knowingly(worker: Worker):
    refused = worker.post("submit", status=409)
    assert refused["issues"]
    worker.post("submit", acknowledge_gaps=True)
    assert worker.view["status"] == "SUBMITTED"
    assert worker.view["record_status"] == "incomplete"
    worker.say("length 12", status=409)


def test_return_reopens_only_named_fields_and_shows_changes(client: TestClient, worker: Worker):
    worker.complete()
    worker.post("submit")
    decide(client, worker, 409, action="return", note="", fields=["crew_count"])
    decide(client, worker, action="return", note="Count again", fields=["crew_count"])
    assert worker.view["status"] == "RETURNED"
    assert worker.view["prompt"]["fields"] == ["crew_count"]
    worker.say("nahi, crew 11 log")
    assert [f["field"] for f in worker.view["facts"] if f["changed_since_return"]] == ["crew_count"]
    worker.say("haan")
    worker.post("submit")


def test_open_question_blocks_filing_until_a_person_answers(client: TestClient, worker: Worker):
    worker.complete()
    worker.post("ask", question="can we pour now?")
    ticket = worker.view["tickets"][0]
    assert ticket["escalate_to"] == "Site engineer"
    assert "Length: 12 m" in ticket["context"]
    worker.post("submit", acknowledge_gaps=True)
    decide(client, worker, 409, action="accept")
    assert client.get("/review/escalations").json()[0]["ticket"]["status"] == "open"
    answer = {"action": "resolve_escalation", "ticket_id": ticket["id"], "note": "Will inspect"}
    decide(client, worker, 409, **answer)
    decide(client, worker, **answer, answered_by="Site engineer")
    decide(client, worker, action="accept")


@pytest.mark.parametrize("question", ["dhalai kar sakte hain kya", "yeh kaun sa block hai?"])
def test_a_question_is_never_stored_as_an_answer(worker: Worker, question: str):
    assert worker.view["prompt"]["fields"] == ["location"]
    worker.say(question)
    assert worker.fact("location")["value"] is None


def test_filing_an_incomplete_record_needs_a_note(client: TestClient, worker: Worker):
    worker.post("submit", acknowledge_gaps=True)
    decide(client, worker, 409, action="accept")
    decide(client, worker, action="accept", note="Site closed, partial record kept")


def test_queue_puts_flagged_records_first(client: TestClient):
    good, asked = Worker(client), Worker(client)
    good.complete()
    good.post("submit")
    asked.post("ask", question="is it safe")
    asked.post("submit", acknowledge_gaps=True)
    assert [i["id"] for i in client.get("/review/queue").json()] == [
        asked.view["id"], good.view["id"],
    ]  # fmt: skip


def test_reviewer_passcode(settings: Settings):
    client = TestClient(create_app(replace(settings, reviewer_passcode="stone")))
    assert client.get("/review/queue").status_code == 401
    assert client.get("/review/queue", headers={"X-Reviewer-Code": "stone"}).status_code == 200


# Audit and retries


def test_audit_detects_edits_to_events_records_and_files(
    client: TestClient, worker: Worker, settings: Settings
):
    worker.say("length 12 meter")
    worker.photo("rebar_photo", "rebar.jpg")
    url = f"/audit/{worker.view['id']}/verify"
    report = client.get(url).json()
    assert report["intact"] and report["matches_record"] and report["files_ok"]

    photo = settings.data_dir / "photos" / worker.fact("rebar_photo")["value"]
    original = photo.read_bytes()
    photo.write_bytes(original + b"x")
    assert not client.get(url).json()["files_ok"]
    photo.write_bytes(original)

    db = sqlite3.connect(settings.data_dir / "cairn.db")
    db.execute(
        "update sessions set document = replace(document, '\"value\":12.0', '\"value\":13.0')"
    )
    db.commit()
    assert not client.get(url).json()["matches_record"]
    db.execute("update events set payload = replace(payload, '12', '13') where seq = 2")
    db.commit()
    db.close()
    broken = client.get(url).json()
    assert not broken["intact"] and broken["broken_at"] == 2


def test_offline_retry_is_harmless(worker: Worker):
    for _ in range(2):
        worker.say("length 12 meter", request_id="r1")
        worker.photo("rebar_photo", "rebar.jpg", request_id="r2")
    assert len(worker.view["turns"]) == 1
    assert len(worker.view["photos"]) == 1


# Packs


def test_unseen_pack_can_be_imported_and_run(client: TestClient):
    source = (REPO_ROOT / "packs" / "ac_service_visit.yaml").read_text(encoding="utf-8")
    assert client.post("/packs/import", json={"source": source}).status_code == 409
    unseen = source.replace("id: ac_service_visit", "id: unseen_task", 1)
    assert (
        client.post("/packs/import", json={"source": unseen}).json()["pack"]["id"] == "unseen_task"
    )
    worker = Worker(client, "unseen_task")
    worker.say("return 24 degree supply 12 degree")
    assert worker.fact("supply_temp")["value"] == 12


def test_no_verdict_words_in_statuses(client: TestClient, worker: Worker):
    worker.complete()
    schema = client.get("/openapi.json").text
    assert "needs_expert_review" in schema
    verdicts = re.compile(r'"(safe|unsafe|approved|compliant)"', re.I)
    assert not verdicts.search(schema)
    assert not verdicts.search(client.get(worker.path).text)


def test_asking_to_repeat_stores_nothing(client: TestClient):
    worker = Worker(client)
    worker.say("phir se bolo")
    assert worker.view["reply"]["kind"] == "info"
    assert not worker.view["tickets"] and worker.fact("location")["value"] is None


def test_numbers_in_an_urgent_report_are_not_measurements(client: TestClient):
    worker = Worker(client)
    worker.say("ek mazdoor ke sir se khoon aa raha hai")
    assert worker.view["tickets"][0]["urgent"] and worker.fact("crew_count")["value"] is None


def test_danger_button_is_always_urgent(client: TestClient):
    worker = Worker(client)
    worker.post("ask", question="kuch gadbad hai", urgent=True)
    ticket = worker.view["tickets"][0]
    assert ticket["urgent"] and ticket["escalate_to"] == "Safety officer"
    assert "112" in ticket["refusal"]["en"]
