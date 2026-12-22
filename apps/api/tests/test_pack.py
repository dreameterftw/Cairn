from pathlib import Path

import pytest

from cairn.config import REPO_ROOT
from cairn.pack import check_pack, default_authority_rules, expression_names, load_packs

SOURCE = (REPO_ROOT / "packs" / "pre_pour_record.yaml").read_text(encoding="utf-8")


def test_shipped_packs_load_and_are_marked_synthetic():
    packs = load_packs(REPO_ROOT / "packs")
    assert {"pre_pour_record", "ac_service_visit"} <= set(packs)
    assert all(pack.synthetic_notice for pack, _ in packs.values())


def test_default_authority_covers_every_category():
    categories = {r.category for r in default_authority_rules()}
    assert categories == {"safety", "engineering", "medical", "legal", "financial"}


@pytest.mark.parametrize(
    ("old", "new", "expected"),
    [
        ("key: width", "key: length", "more than once"),
        ("expr: length >= width", "expr: length >= height", "unknown field: height"),
        ("expr: length >= width", "expr: __import__('os')", "unknown function"),
        ("expr: length >= width", "expr: length.real > 1", "Attribute"),
        ("type: date", "type: moment", "Input should be"),
    ],
)
def test_reports_mistakes_in_plain_language(old: str, new: str, expected: str):
    report = check_pack(SOURCE.replace(old, new, 1))
    assert not report.ok
    assert expected in " ".join(p.message for p in report.problems)


def test_reports_yaml_line_number():
    report = check_pack("id: a\ntitle: [oops\nsteps: 1")
    assert not report.ok
    assert report.problems[0].where.startswith("line")


def test_warns_when_a_message_sounds_like_a_verdict():
    report = check_pack(SOURCE.replace("They may have been swapped.", "This is safe."))
    assert any("verdict" in p.message for p in report.problems)


def test_expression_names_excludes_functions():
    assert expression_names("abs(a - b) <= max(c, 1)") == {"a", "b", "c"}


def test_broken_pack_file_names_the_file(tmp_path: Path):
    (tmp_path / "bad.yaml").write_text("id: bad", encoding="utf-8")
    with pytest.raises(ValueError, match="bad.yaml"):
        load_packs(tmp_path)
