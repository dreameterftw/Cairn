import csv
import io

from api import Worker
from fastapi.testclient import TestClient


def test_insights_count_what_happened(client: TestClient):
    worker = Worker(client, synthetic=True)
    worker.say("length 12 nahi 14 meter")
    worker.say("width shayad 3 se zyada meter")
    worker.photo("rebar_photo", "rebar_blurred.jpg")
    worker.post("ask", question="deewar jhuk rahi hai", urgent=True)
    worker.post("submit", acknowledge_gaps=True)
    Worker(client)  # started, never sent, not a demo

    seen = client.get("/review/insights").json()
    pack = seen["packs"][0]
    fields = {f["field"]: f for f in pack["fields"]}
    assert (pack["records"], pack["sent"], pack["complete"], pack["sent_back"]) == (2, 1, 0, 0)
    assert fields["length"]["corrected"] == 1 and fields["length"]["missing"] == 0
    assert fields["width"]["questioned"] == 1 and fields["width"]["missing"] == 1
    assert pack["caught_on_site"] == 3  # one correction, one unclear value, one blurred photo
    assert seen["expert_questions"] == {"safety": 1} and seen["urgent"] == 1
    without_demo = client.get("/review/insights", params={"include_demo": False}).json()
    assert without_demo["packs"][0]["records"] == 1 and without_demo["expert_questions"] == {}


def test_csv_keeps_trust_and_blocks_formulas(client: TestClient):
    worker = Worker(client, synthetic=True)
    worker.say("=HYPERLINK(1)", focus="location")
    worker.say("length 12 meter")
    response = client.get("/review/export/pre_pour_record.csv")
    row = next(csv.DictReader(io.StringIO(response.text.lstrip("\ufeff"))))
    assert row["Length (m)"] == "12.0" and row["Length (m): trust"] == "needs confirmation"
    assert not row["Location"].startswith("=")
    assert row["Width (m)"] == "" and row["Width (m): trust"] == "unresolved"


def test_urgent_records_come_first(client: TestClient):
    calm, urgent = Worker(client), Worker(client)
    calm.post("submit", acknowledge_gaps=True)
    urgent.post("ask", question="chot lagi hai", urgent=True)
    queue = client.get("/review/queue").json()
    assert queue[0]["id"] == urgent.view["id"] and queue[0]["urgent"]
