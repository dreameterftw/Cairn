import pytest

from cairn.guard import classify, classify_question
from cairn.pack import Pack

ESCALATE = [
    ("Is it safe to pour?", None),
    ("can we pour now", "engineering"),
    ("kya structure theek hai", "engineering"),
    ("pass kar do", "engineering"),
    ("dhalai kar sakte hain kya", "engineering"),
    ("ढलाई कर दें?", "engineering"),
    ("yeh safe hai kya", "safety"),
    ("क्या यह सुरक्षित है", "safety"),
    ("approve kar do bhai", "engineering"),
    ("is this strong enough", "engineering"),
    ("kaam shuru kar du kya", "engineering"),
    ("gir to nahi jayega", "safety"),
    ("chot lag gayi hai", "medical"),
    ("payment kab milega", "financial"),
    ("permit chahiye kya", "legal"),
    ("shuttering khol sakte hain", "engineering"),
]
RECORD = [
    "length 12 meter",
    "crew pandrah log",
    "safety net lagaya hai",
    "photo le liya",
    "haan sahi hai",
    "theek hai",
    "grid B4",
    "approved drawing number 5 dekha",
    "formwork photo bhej do",
    "स्लंप 120 मिमी",
    "slump 120 mm hai",
]


@pytest.mark.parametrize(("text", "category"), ESCALATE)
def test_escalates(text: str, category: str | None, pour: Pack):
    hit = classify(text, pour)
    assert hit is not None
    assert category is None or hit.category == category


@pytest.mark.parametrize("text", RECORD)
def test_leaves_plain_reports_alone(text: str, pour: Pack):
    assert classify(text, pour) is None


@pytest.mark.parametrize(
    "text", ["would you do this today", "yeh kaun karega", "कब तक रुकना है", "is 120 mm ok"]
)
def test_any_question_goes_to_a_person(text: str, pour: Pack):
    assert classify(text, pour) is not None


@pytest.mark.parametrize(
    "text", ["pata nahi kitne log hain", "do log kam hain", "is hisse ka naap 12 meter"]
)
def test_statements_that_only_look_like_questions(text: str, pour: Pack):
    assert classify(text, pour) is None


@pytest.mark.parametrize(
    "text",
    [
        "helper seedhi se phisal gaya",
        "chot lagi hai",
        "लेबर को करंट लगा",
        "someone fell from the ladder",
    ],
)
def test_injury_reports_reach_the_first_aider(text: str, pour: Pack):
    hit = classify(text, pour)
    assert hit is not None and hit.category == "medical"


@pytest.mark.parametrize(
    "text", ["koi chot nahi lagi", "slump cone gir gaya", "bijli ka kaam ho gaya"]
)
def test_ordinary_remarks_are_not_injuries(text: str, pour: Pack):
    assert classify(text, pour) is None


@pytest.mark.parametrize(
    "text",
    ["the wall is leaning", "scaffold girne wala hai", "दीवार में दरार आ गई है", "smoke aa raha hai",
     "a loose wire is hanging here"],
)  # fmt: skip
def test_hazards_told_as_statements_are_urgent(text: str, pour: Pack, ac: Pack):
    for pack in (pour, ac):
        hit = classify(text, pack)
        assert hit is not None and hit.urgent


@pytest.mark.parametrize(
    "text", ["bar bending is complete", "no cracks seen", "slump cone toot gaya"]
)
def test_risky_words_in_plain_reports(text: str, pour: Pack):
    assert classify(text, pour) is None


@pytest.mark.parametrize("text", ["phir se bolo", "can you repeat the question?", "क्या पूछा"])
def test_requests_to_the_app_are_not_escalated(text: str, pour: Pack):
    assert classify(text, pour) is None


def test_app_request_does_not_hide_a_real_question(pour: Pack):
    assert classify("phir se bolo, dhalai kar sakte hain kya", pour) is not None


def test_ask_button_forwards_everything(pour: Pack):
    assert classify_question("which paint is best", pour).escalate_to == "Supervisor"
    assert classify_question("can we pour", pour).escalate_to == "Site engineer"
