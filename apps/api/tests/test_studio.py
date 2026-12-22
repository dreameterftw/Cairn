import pytest
from fastapi.testclient import TestClient

from cairn.draft import DraftError, draft_pack
from cairn.pack import Pack, check_pack

CHECKLIST = """
Site details:
1. Site name
2. Inspection date
Readings:
- Length (m)
- Oil temperature (°C)
- Number of bolts
- Machine type (diesel/electric)
- Is the guard fitted?
- Photo of the panel
- Remarks (optional)
"""


def test_checklist_becomes_a_pack_that_loads(pour: Pack):
    report = check_pack(draft_pack(CHECKLIST, "Generator visit", [pour]))
    assert report.pack, report.problems
    assert [s.title.en for s in report.pack.steps] == ["Site details", "Readings"]
    kinds = {f.key: (f.type, f.unit) for f in report.pack.fields}
    assert kinds == {
        "site_name": ("text", None),
        "inspection_date": ("date", None),
        "length": ("number", "m"),
        "oil_temperature": ("number", "°C"),
        "number_of_bolts": ("number", None),
        "machine_type": ("enum", None),
        "is_the_guard_fitted": ("bool", None),
        "photo_of_the_panel": ("photo", None),
        "remarks": ("text", None),
    }
    assert not report.pack.field("remarks").required


def test_known_labels_borrow_hindi_from_other_packs(pour: Pack):
    pack = check_pack(draft_pack("Length (m)\nWobble factor", "Job", [pour])).pack
    assert pack
    assert pack.field("length").label.hi == "लंबाई"
    assert "translate" in pack.field("wobble_factor").label.hi
    assert pack.field("length").range is None  # limits are never guessed


def test_csv_columns_are_respected(pour: Pack):
    source = "step,label,type,unit,required\nA,Speed,number,,yes\nA,Note,text,,no\n"
    pack = check_pack(draft_pack(source, "Fan", [pour])).pack
    assert pack and len(pack.steps) == 1
    assert not pack.field("note").required


def test_empty_checklist_is_explained(pour: Pack):
    with pytest.raises(DraftError, match="at least one"):
        draft_pack("  \n ", "X", [pour])


def test_unseen_checklist_to_running_job(client: TestClient):
    """The evaluation-day path: paste, draft, rehearse, import, run."""
    body = {"checklist": CHECKLIST, "title": "Generator visit"}
    source = client.post("/packs/draft", json=body).json()["source"]
    lines = ["Rampur depot", "date 14/03/2026", "length dhai meter, oil temperature 61 degree",
             "is it safe to start?"]  # fmt: skip
    result = client.post("/packs/rehearse", json={"source": source, "lines": lines}).json()
    heard = {r["field"]: r["display"]["en"] for line in result["lines"] for r in line["readings"]}
    assert heard == {
        "site_name": "Rampur depot",
        "inspection_date": "2026-03-14",
        "length": "2.5 m",
        "oil_temperature": "61 °C",
    }
    assert result["lines"][3]["refused"]["category"] == "safety"
    first = client.post("/packs/rehearse", json={"source": source, "lines": lines[3:]}).json()
    assert first["lines"][0]["readings"] == []
    assert client.post("/packs/import", json={"source": source}).json()["pack"]
    assert client.post("/sessions", json={"pack_id": "generator_visit"}).status_code == 201


def test_rehearsal_reports_broken_rules_and_gaps(client: TestClient, pour: Pack):
    source = client.get("/packs/pre_pour_record/source").json()["source"]
    lines = ["12 by 3 by 0.2 meter", "volume 9 cubic meter"]
    result = client.post("/packs/rehearse", json={"source": source, "lines": lines}).json()
    assert "does not match" in result["broken_rules"][0]["en"]
    assert "Crew count" in [m["en"] for m in result["missing"]]
    assert client.post("/packs/rehearse", json={"source": "id: x", "lines": []}).status_code == 422
