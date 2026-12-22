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
    matched: str


def _hit(rule: AuthorityRule, matched: str) -> GuardHit:
    return GuardHit(
        rule_id=rule.id,
        category=rule.category,
        escalate_to=rule.escalate_to,
        refusal=rule.refusal,
        matched=matched,
    )


def classify(text: str, pack: Pack) -> GuardHit | None:
    """Finds who should answer. Cairn answers no questions, so every question goes to someone.

    Pack rules come first because they name the most specific expert. A question that no
    rule recognises goes to the supervisor: missing one is worse than forwarding one too many.
    """
    lowered = re.sub(r"\s+", " ", shadow(text)).replace("’", "'")
    for rule in (*pack.authority_rules, *default_authority_rules()):
        for pattern in rule.patterns:
            if match := re.search(pattern, lowered, re.I):
                return _hit(rule, match.group())
    return _hit(UNMATCHED, text) if is_question(text) else None


def classify_question(text: str, pack: Pack) -> GuardHit:
    """For the "Ask the expert" button. Cairn answers nothing, so everything is forwarded."""
    return classify(text, pack) or _hit(UNMATCHED, text)


def from_second_reader(category: str) -> GuardHit:
    """The optional model may add an escalation the patterns missed. It can never remove one."""
    hit = _hit(UNMATCHED, "second reader")
    return hit.model_copy(update={"category": category, "rule_id": "second_reader"})
