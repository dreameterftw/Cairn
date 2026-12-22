import pytest

from cairn.quantities import SOUND_ALIKE, convert, parse_quantities
from cairn.text import normalize

CASES = [
    # digits and separators
    ("12", 12, None),
    ("12.5 m", 12.5, "m"),
    ("१२ मीटर", 12, "m"),
    ("०.२ मीटर", 0.2, "m"),
    ("1,200 kg", 1200, "kg"),
    ("1,20,000", 120000, None),
    (".5 m", 0.5, "m"),
    ("150mm", 150, "mm"),
    # colloquial fractions, roman
    ("dedh meter", 1.5, "m"),
    ("dhai meter", 2.5, "m"),
    ("adhai feet", 2.5, "ft"),
    ("saade teen meter", 3.5, "m"),
    ("sadhe 3 metre", 3.5, "m"),
    ("paune do meter", 1.75, "m"),
    ("sawa do feet", 2.25, "ft"),
    ("sava teen", 3.25, None),
    ("sawa meter", 1.25, "m"),
    ("aadha meter", 0.5, "m"),
    ("dedh sau", 150, None),
    ("dhai hazaar", 2500, None),
    ("saade teen sau mm", 350, "mm"),
    ("sawa sau", 125, None),
    ("paune do sau", 175, None),
    # colloquial fractions, Devanagari
    ("डेढ़ मीटर", 1.5, "m"),
    ("ढाई मीटर", 2.5, "m"),
    ("साढ़े तीन मीटर", 3.5, "m"),
    ("पौने दो मीटर", 1.75, "m"),
    ("सवा दो फुट", 2.25, "ft"),
    ("आधा इंच", 0.5, "in"),
    ("साढ़े चार सौ", 450, None),
    # number words
    ("barah meter", 12, "m"),
    ("baarah metre", 12, "m"),
    ("बारह मीटर", 12, "m"),
    ("pandrah log", 15, None),
    ("pachas", 50, None),
    ("पच्चीस", 25, None),
    ("ek sau bees", 120, None),
    ("do sau pachas mm", 250, "mm"),
    ("एक सौ बीस मिमी", 120, "mm"),
    ("twenty five", 25, None),
    ("one hundred and twenty mm", 120, "mm"),
    ("two thousand five hundred", 2500, None),
    ("ek lakh", 100000, None),
    # decimals and fractions in words
    ("zero point two metre", 0.2, "m"),
    ("zero point two five", 0.25, None),
    ("point five meter", 0.5, "m"),
    ("teen point do meter", 3.2, "m"),
    ("शून्य दशमलव दो मीटर", 0.2, "m"),
    ("two and a half feet", 2.5, "ft"),
    ("teen aur aadha", 3.5, None),
    ("three quarters", 0.75, None),
    ("3/4 inch", 0.75, "in"),
    ("3 1/2 inch", 3.5, "in"),
    ("point twenty five", 0.25, None),
    # English number words written in Devanagari, as Hindi speech recognition often does
    ("जीरो पॉइंट टू मीटर", 0.2, "m"),
    ("ट्वेंटी फोर डिग्री", 24, "°C"),
    ("वन हंड्रेड ट्वेंटी", 120, None),
    ("teen chauthai inch", 0.75, "in"),
    ("तीन चौथाई इंच", 0.75, "in"),
    # units
    ("7 cubic meter", 7, "m3"),
    ("7.2 m3", 7.2, "m3"),
    ("saat ghan meter", 7, "m3"),
    ("24 degree celsius", 24, "°C"),
    ("5 foot 6 inch", 5.5, "ft"),
    ("65 psi", 65, "psi"),
]


@pytest.mark.parametrize(("text", "value", "unit"), CASES)
def test_reads_quantity(text: str, value: float, unit: str | None):
    found = parse_quantities(normalize(text))
    assert [(q.value, q.unit) for q in found] == [(value, unit)]


@pytest.mark.parametrize(
    "text",
    [
        "photo bhej do",
        "pass kar do",
        "कर दो",
        "do not start",
        "grid B4",
        "ke saath",
        "saade meter",
        "12/03/2026",
        "2026-03-12",
        "kuch nahi",
        "tin shed",
        "seven point to cubic meter",
    ],
)
def test_ignores_what_is_not_a_quantity(text: str):
    assert parse_quantities(normalize(text)) == []


def test_reads_several_in_order():
    found = parse_quantities("length barah meter width teen meter depth 0.2")
    assert [q.value for q in found] == [12, 3, 0.2]


def test_adjacent_numbers_stay_separate():
    assert [q.value for q in parse_quantities("do teen log")] == [2, 3]
    assert [q.value for q in parse_quantities("10-12 log")] == [10, 12]


def test_offsets_point_at_the_words():
    text = "lambai saade teen meter hai"
    q = parse_quantities(text)[0]
    assert text[q.start : q.end] == "saade teen meter"


@pytest.mark.parametrize(
    ("value", "unit", "target", "expected"),
    [(200, "mm", "m", 0.2), (10, "ft", "m", 3.048), (5, None, "m", 5), (5, "kg", "m", None)],
)
def test_converts_only_within_a_dimension(value, unit, target, expected):
    assert convert(value, unit, target) == expected


def test_sound_alikes_are_symmetric():
    assert 50 in SOUND_ALIKE[15]
    assert all(n in SOUND_ALIKE[m] for n, others in SOUND_ALIKE.items() for m in others)


@pytest.mark.parametrize(
    ("text", "values"),
    [
        ("one twenty mm", [120]),
        ("two fifty five", [255]),
        ("twenty one", [21]),
        ("one, twenty", [1, 20]),
    ],
)
def test_everyday_english_hundreds(text: str, values: list[float]):
    assert [q.value for q in parse_quantities(text)] == values


@pytest.mark.parametrize(
    ("text", "value", "unit"),
    [
        ("seventy-five millimetres", 75, "mm"),
        ("do meter chalis centimeter", 2.4, "m"),
        ("paanch foot chhe inch", 5.5, "ft"),
        ("77 degrees fahrenheit", 77, "°F"),
        ("three quarters of a metre", 0.75, "m"),
    ],
)
def test_everyday_units(text: str, value: float, unit: str):
    assert [(q.value, q.unit) for q in parse_quantities(text)] == [(value, unit)]


def test_silent_h_in_spoken_teens():
    heard = ["बारा", "पंद्रा", "सोला", "अठारा"]
    assert [parse_quantities(w)[0].value for w in heard] == [12, 15, 16, 18]
    assert not parse_quantities("तेरा")


def test_separate_lengths_are_not_joined():
    assert [q.value for q in parse_quantities("12 meter, 30 cm")] == [12, 30]


def test_fahrenheit_is_converted():
    assert convert(77, "°F", "°C") == 25
    assert convert(25, "°C", "°F") is None
