"""Authority guard: spots questions the worker's record must not answer."""

import re

from pydantic import BaseModel

from cairn.pack import AuthorityRule, Bilingual, Pack, default_authority_rules
from cairn.text import shadow

UNMATCHED = AuthorityRule(
    id="any_other_question",
    patterns=["."],
    category="engineering",
    escalate_to="Supervisor",
    refusal=Bilingual(
        en="I only record evidence, so I do not answer questions. I have sent this to your "
        "supervisor.",
        hi="मैं केवल सबूत दर्ज करता हूँ, सवालों का जवाब नहीं देता। मैंने यह आपके सुपरवाइज़र को भेज दिया है।",
    ),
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
    """Pack rules are checked first because they name the most specific expert."""
    lowered = re.sub(r"\s+", " ", shadow(text)).replace("’", "'")
    for rule in (*pack.authority_rules, *default_authority_rules()):
        for pattern in rule.patterns:
            if match := re.search(pattern, lowered, re.I):
                return _hit(rule, match.group())
    return None


def classify_question(text: str, pack: Pack) -> GuardHit:
    """For the "Ask the expert" button. Cairn answers nothing, so everything is forwarded."""
    return classify(text, pack) or _hit(UNMATCHED, text)


def from_second_reader(category: str) -> GuardHit:
    """The optional model may add an escalation the patterns missed. It can never remove one."""
    hit = _hit(UNMATCHED, "second reader")
    return hit.model_copy(update={"category": category, "rule_id": "second_reader"})
