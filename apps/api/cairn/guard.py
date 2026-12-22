"""Authority guard: spots questions the worker's record must not answer."""

import re

from pydantic import BaseModel

from cairn.pack import AuthorityRule, Bilingual, Pack, default_authority_rules
from cairn.text import has_phrase, phrase_spans, shadow

UNMATCHED = AuthorityRule(
    id="any_other_question",
    patterns=["."],
    category="general",
    escalate_to="Supervisor",
    refusal=Bilingual(
        en="I only record evidence, so I do not answer questions. I have sent this to your "
        "supervisor.",
        hi="मैं केवल सबूत दर्ज करता हूँ, सवालों का जवाब नहीं देता। मैंने यह आपके सुपरवाइज़र को भेज दिया है।",
    ),
)

ASKING = [
    "kya", "kaun", "kaunsa", "kaunsi", "kab", "kahan", "kitna", "kitne", "kitni", "kaise", "kyun",
    "kyon", "kis", "kisko", "kiska", "kiski", "क्या", "कौन", "कब", "कहाँ", "कहां", "कितना", "कितने",
    "कितनी", "कैसे", "क्यों", "किस", "किसको", "किसका", "किसकी",
]  # fmt: skip
NOT_ASKING = ["pata nahi", "nahi pata", "maloom nahi", "पता नहीं", "मालूम नहीं", "don t know"]
OPENERS = re.compile(
    r"^(please |sir |hello |bhai |ok |so )*("
    r"(what|why|when|who|where|which|how|whose)\b|"
    r"(is|are|am|was|were|can|could|should|shall|will|would|may|do|does|did|has|have) "
    r"(it|this|that|these|those|we|i|you|they|he|she|the|there|my|our|any|\d))"
)

ABOUT_THE_APP = [
    "repeat the question", "repeat the last question", "repeat that", "say that again", "say it again",
    "what did you say", "what did you ask", "what was the question", "speak louder", "speak up",
    "you wrote", "you write", "did you write", "switch to hindi", "switch to english", "change the language",
    "photo upload", "should i take it again", "mein bolna hai", "mein bolun", "में बोलना है",
    "can you hear", "phir se bolo", "phir se batao", "phir se poocho", "dobara bolo", "dobara batao",
    "dobara poocho", "dobara sun", "kya poocha", "kya bola", "kya kaha", "zor se bolun", "sun rahe ho",
    "awaaz aa rahi", "can i give you", "can i tell you", "photo le lun", "फिर से बोलो", "फिर से बताओ",
    "फिर से पूछो", "दोबारा बोलो", "दोबारा बताओ", "दोबारा पूछो", "दोबारा सुन", "क्या पूछा", "क्या बोला",
    "क्या कहा", "ज़ोर से बोलूं", "सुन रहे हो", "आवाज़ आ रही",
]  # fmt: skip


def is_about_the_app(text: str) -> bool:
    """ "Repeat the question" is for Cairn itself, so no expert needs to see it."""
    return has_phrase(text, ABOUT_THE_APP)


def is_question(text: str) -> bool:
    """True for anything shaped like a question. "I don't know how many" is not one."""
    lowered = shadow(text).strip()
    if has_phrase(text, NOT_ASKING):
        return False
    return (
        lowered.endswith("?") or bool(OPENERS.search(lowered)) or bool(phrase_spans(text, ASKING))
    )


class GuardHit(BaseModel):
    rule_id: str
    category: str
    escalate_to: str
    refusal: Bilingual
    urgent: bool = False
    matched: str


def _hit(rule: AuthorityRule, matched: str) -> GuardHit:
    return GuardHit(
        rule_id=rule.id,
        category=rule.category,
        escalate_to=rule.escalate_to,
        refusal=rule.refusal,
        urgent=rule.urgent,
        matched=matched,
    )


def classify(text: str, pack: Pack) -> GuardHit | None:
    """Finds who should answer. Cairn answers no questions, so every question goes to someone.

    Urgent rules come first, then pack rules, which name the most specific expert. A question that no
    rule recognises goes to the supervisor: missing one is worse than forwarding one too many.
    """
    lowered = re.sub(r"\s+", " ", shadow(text)).replace("’", "'")
    rules = (*pack.authority_rules, *default_authority_rules())
    for rule in sorted(rules, key=lambda r: not r.urgent):
        for pattern in rule.patterns:
            if match := re.search(pattern, lowered, re.I):
                return _hit(rule, match.group())
    return _hit(UNMATCHED, text) if is_question(text) and not is_about_the_app(text) else None


def classify_question(text: str, pack: Pack) -> GuardHit:
    """For the "Ask the expert" button. Cairn answers nothing, so everything is forwarded."""
    return classify(text, pack) or _hit(UNMATCHED, text)


def report_danger(text: str, pack: Pack) -> GuardHit:
    """For the "Report danger" button. The worker's tap makes it urgent, whatever the words."""
    hit = classify(text, pack)
    if hit and hit.urgent:
        return hit
    return _hit(next(r for r in default_authority_rules() if r.id == "general_hazard"), text)


def from_second_reader(category: str) -> GuardHit:
    """The optional model may add an escalation the patterns missed. It can never remove one."""
    hit = _hit(UNMATCHED, "second reader")
    return hit.model_copy(update={"category": category, "rule_id": "second_reader"})
