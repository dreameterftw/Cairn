"""Dry run of a pack against sample sentences. Nothing is stored."""

from typing import Any

from pydantic import BaseModel

from cairn import assess, extract, guard
from cairn.messages import show
from cairn.models import Question, Value
from cairn.pack import Bilingual, Pack
from cairn.text import normalize


class Reading(BaseModel):
    field: str
    label: Bilingual
    display: Bilingual
    quote: str


class LineResult(BaseModel):
    text: str
    readings: list[Reading]
    questions: list[Question]
    refused: guard.GuardHit | None


class Rehearsal(BaseModel):
    lines: list[LineResult]
    broken_rules: list[Bilingual]
    missing: list[Bilingual]


def rehearse(pack: Pack, lines: list[str]) -> Rehearsal:
    """Reads each line in order. A bare answer goes to the first step with gaps."""
    values: dict[str, Any] = {}
    results = []
    for line in filter(None, (normalize(raw) for raw in lines)):
        refused = guard.classify(line, pack)
        expected = _expected(pack, values)
        found = extract.extract(line, pack, expected, is_question=refused is not None)
        for c in found.candidates:
            values[c.field] = c.value
        results.append(
            LineResult(
                text=line, questions=found.questions, refused=refused,
                readings=[_reading(pack, c.field, c.value, c.quote) for c in found.candidates],
            )
        )  # fmt: skip
    broken = [
        rule.message
        for rule in pack.rules
        if rule.expr
        and (not rule.when or assess.evaluate(rule.when, values))
        and assess.evaluate(rule.expr, values) is False
    ]
    missing = [f.label for f in pack.fields if f.required and f.key not in values]
    return Rehearsal(lines=results, broken_rules=broken, missing=missing)


def _expected(pack: Pack, values: dict[str, Any]) -> list[str]:
    for step in pack.steps:
        open_fields = [
            f.key for f in step.fields if f.required and f.type != "photo" and f.key not in values
        ]
        if open_fields:
            return open_fields
    return []


def _reading(pack: Pack, key: str, value: Value, quote: str) -> Reading:
    spec = pack.field(key)
    return Reading(field=key, label=spec.label, display=show(spec, value), quote=quote)
