import random
from datetime import date

import pytest

from cairn.extract import extract, quote_in, yes_or_no
from cairn.pack import Pack
from cairn.text import normalize

DIMS = ["length", "width", "depth"]


def values(text: str, pack: Pack, expected: list[str] | None = None) -> dict:
    found = extract(normalize(text), pack, expected or [], today=date(2026, 3, 12))
    return {c.field: c.value for c in found.candidates}


@pytest.mark.parametrize(
    "text",
    [
        "length barah meter width teen meter depth zero point two meter",
        "lambai 12 meter, chaudai 3 meter, gehrai 20 cm",
        "12 meter length, 3 meter width, 0.2 meter depth",
        "लंबाई बारह मीटर चौड़ाई तीन मीटर गहराई शून्य दशमलव दो मीटर",
        "length hai 12 meter aur width hai teen meter, depth 200 mm hai",
        "12 by 3 by 0.2 meter",
        "12x3x0.2",
        "length, 12 meter. width 3 meter. depth 0.2",
    ],
)
def test_one_sentence_fills_three_fields(text: str, pour: Pack):
    assert values(text, pour, DIMS) == {"length": 12, "width": 3, "depth": 0.2}


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("length 12 nahi 14 meter", 14),
        ("length 12 meter, nahi, 14 meter", 14),
        ("length 12 meter sorry 14 meter", 14),
        ("लंबाई 12 नहीं 14 मीटर", 14),
        ("nahi, 14 meter", 14),
        ("length 12 meter, galat bola, 14 meter", 14),
    ],
)
def test_spoken_correction_wins(text: str, expected: float, pour: Pack):
    assert values(text, pour, ["length"]) == {"length": expected}


def test_correction_keeps_the_earlier_value(pour: Pack):
    found = extract("length 12 nahi 14 meter", pour, [])
    assert found.candidates[0].corrected_from == [12]


@pytest.mark.parametrize(
    ("text", "kind"),
    [
        ("length 12 meter 14 meter", "ambiguous"),
        ("crew do teen log", "ambiguous"),
        ("length 12 kilo", "unit_mismatch"),
        ("length 12 meter nahi hai", "negated"),
        ("length 12 meter se thoda kam", "not_exact"),
    ],
)
def test_unclear_values_become_questions(text: str, kind: str, pour: Pack):
    found = extract(text, pour, [])
    assert found.candidates == []
    assert [q.kind for q in found.questions] == [kind]


def test_bare_number_answers_only_the_question_asked(pour: Pack):
    assert values("15", pour, ["crew_count"]) == {"crew_count": 15}
    assert values("15", pour, DIMS) == {}
    assert values("15", pour) == {}


def test_count_next_to_its_noun(pour: Pack):
    assert values("length 12 meter 8 mazdoor", pour) == {"length": 12, "crew_count": 8}


def test_unit_and_hedge_are_reported(pour: Pack):
    found = extract("lagbhag length 12", pour, []).candidates[0]
    assert found.hedged and found.unit_assumed


def test_saying_unknown_yields_nothing(pour: Pack):
    found = extract("length pata nahi 12 hoga", pour, ["length"])
    assert found.says_unknown and not found.candidates


def test_location_code_is_not_a_number(pour: Pack):
    assert values("grid B4, length 12 meter", pour) == {"location": "B4", "length": 12}
    assert values("ground floor ke paas", pour, ["location"]) == {
        "location": "ground floor ke paas"
    }


def test_kal_is_never_guessed(pour: Pack):
    found = extract("date kal ki hai", pour, ["planned_date"])
    assert [q.kind for q in found.questions] == ["say_full_date"]
    assert values("date aaj", pour) == {"planned_date": "2026-03-12"}
    assert values("date 14/03/2026", pour) == {"planned_date": "2026-03-14"}


def test_second_pack_needs_no_engine_change(ac: Pack):
    said = "return 24 degree supply 12 degree gas pressure 65 psi"
    assert values(said, ac) == {"return_temp": 24, "supply_temp": 12, "gas_pressure": 65}
    assert values("filter saaf kiya, leak nahi hai", ac) == {
        "filter_cleaned": True,
        "leak_seen": False,
    }
    assert values("split", ac, ["unit_type"]) == {"unit_type": "split"}


def test_correction_that_repeats_the_field_word(pour: Pack):
    found = extract("crew bees log, arre nahi, pachees log", pour, [])
    assert [(c.value, c.corrected_from) for c in found.candidates] == [(25, [20])]
    assert not found.questions


def test_correction_is_never_stored_as_free_text(pour: Pack):
    found = extract("nahi, 14", pour, ["location"])
    assert not found.candidates


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("slump 100 mm, arre ruko, galat padha, 115 mm hai", [("slump", 115)]),
        ("aath meter lambi, dhai meter chaudi", [("length", 8), ("width", 2.5)]),
    ],
)
def test_more_ways_to_say_it(text: str, expected: list, pour: Pack):
    found = extract(text, pour, ["slump"])
    assert [(c.field, c.value) for c in found.candidates] == expected


def test_vague_number_is_asked_about(ac: Pack):
    found = extract("return was twenty something", ac, [])
    assert not found.candidates and found.questions[0].kind == "not_exact"


def test_misspelt_hindi_and_leading_no(ac: Pack):
    found = extract("फिलटर क्लीन कर दिया, no leakage anywhere", ac, [])
    assert {c.field: c.value for c in found.candidates} == {
        "filter_cleaned": True,
        "leak_seen": False,
    }


def test_chauda_is_wide_and_chaudah_is_fourteen(pour: Pack):
    found = extract("paanch meter lamba, dhai meter chauda, bees centimeter mota", pour, [])
    assert {c.field: c.value for c in found.candidates} == {"length": 5, "width": 2.5, "depth": 0.2}
    assert extract("crew chaudah log", pour, []).candidates[0].value == 14


def test_unknown_blanks_only_its_own_clause(ac: Pack):
    found = extract("supply 13 degree hai, return abhi naapa nahi", ac, [])
    assert [(c.field, c.value, c.quote) for c in found.candidates] == [
        ("supply_temp", 13, "supply 13 degree")
    ]


@pytest.mark.parametrize(
    ("text", "leak"),
    [
        ("no sign of any leak", False),
        ("paani kahin se nahi tapak raha", False),
        ("paani tapak raha hai", True),
        ("leakage nahi hai", False),
    ],
)
def test_leak_wording(text: str, leak: bool, ac: Pack):
    assert [(c.field, c.value) for c in extract(text, ac, []).candidates] == [("leak_seen", leak)]


def test_negation_between_two_items_is_asked_about(ac: Pack):
    found = extract("filter saaf nahi leak hai", ac, [])
    assert "leak_seen" not in {c.field for c in found.candidates}


def test_option_ignores_a_nahi_about_something_else(ac: Pack):
    found = extract("window AC hai, filter saaf nahi hua", ac, ["unit_type"])
    assert {c.field: c.value for c in found.candidates} == {
        "unit_type": "window",
        "filter_cleaned": False,
    }


def test_random_sentences_never_crash_and_always_quote(pour: Pack, ac: Pack):
    """Any mix of known words must be read, asked about or ignored, never fail."""
    numbers = (
        "ek do dhai saade paune chaudah chauda sau pachas seventy - five 12 3.5 point half aur"
    )
    joining = (
        "nahi matlab , . ? hai x by se zyada shayad pata wait kya raha no meter cm mm degree psi"
    )
    for pack in (pour, ac):
        fields = [w for f in pack.fields for w in f.synonyms]
        options = [w for f in pack.fields for o in f.options for w in o.synonyms]
        words = [*fields, *options, *numbers.split(), *joining.split()]
        rng = random.Random(7)
        for _ in range(1000):
            text = " ".join(rng.choices(words, k=rng.randint(1, 12)))
            asked = [f.key for f in rng.sample(pack.fields, 3)]
            for c in extract(text, pack, asked).candidates:
                assert c.quote == text[c.start : c.end], text


def test_distant_negation_is_asked_about(ac: Pack):
    found = extract("filter dho diya paani kahin se bhi nahi tapak raha", ac, [])
    assert [(q.field, q.kind) for q in found.questions] == [
        ("filter_cleaned", "ambiguous"),
        ("leak_seen", "ambiguous"),
    ]


def test_every_quote_is_literally_in_the_transcript(pour: Pack):
    text = "Lambai barah meter, chaudai teen meter, crew pandrah log"
    found = extract(text, pour, [])
    assert len(found.candidates) == 3
    assert all(c.quote == text[c.start : c.end] for c in found.candidates)


def test_quote_check():
    assert quote_in("length १२ meter", "Length 12")
    assert not quote_in("length barah meter", "length 12")
    assert not quote_in("anything", " ")


@pytest.mark.parametrize(
    ("text", "answer"),
    [
        ("haan", "yes"),
        ("haan sahi hai", "yes"),
        ("theek hai", "yes"),
        ("हाँ", "yes"),
        ("nahi", "no"),
        ("galat hai", "no"),
        ("नहीं", "no"),
        ("nahi 14 meter", None),
        ("", None),
        ("haan length 12", None),
    ],
)
def test_yes_or_no(text: str, answer: str | None):
    assert yes_or_no(text) == answer


def test_unexplained_second_number_is_asked_about(pour: Pack):
    found = extract("length 10 meters, 20, 11 meters", pour, ["length"])
    assert not found.candidates and found.questions[0].kind == "ambiguous"
