"""Derives trust, issues, step status and record status from what was recorded.

Everything here is a pure function of the session and the pack. No model takes part.
"""

from typing import Any

from simpleeval import EvalWithCompoundTypes, InvalidExpression

from cairn import messages as msg
from cairn.messages import bi
from cairn.models import (
    Evidence,
    Fact,
    FactView,
    Fix,
    Issue,
    Photo,
    RecordStatus,
    Session,
    StepStatus,
    StepView,
    Trust,
    Value,
)
from cairn.pack import ALLOWED_FUNCTIONS, Bilingual, FieldSpec, Pack, Rule, expression_names
from cairn.quantities import SOUND_ALIKE

LOW_CONFIDENCE = 0.6
SAME_WITHIN = 0.005

SAY = Fix(action="say_again", label=bi("Add it now", "अभी बताएँ"))
SAY_AGAIN = Fix(action="say_again", label=bi("Say it again", "फिर से बोलें"))
CONFIRM = Fix(action="confirm", label=bi("Check the value", "आँकड़ा जाँचें"))
CHOOSE = Fix(action="choose", label=bi("Choose the right one", "सही चुनें"))
RETAKE = Fix(action="take_photo", label=bi("Take the photo again", "दोबारा फ़ोटो लें"))
TAKE = Fix(action="take_photo", label=bi("Take a photo", "फ़ोटो लें"))
BLUR = Fix(action="blur_faces", label=bi("Blur the face", "चेहरा धुंधला करें"))
WAIT = Fix(action="wait_expert", label=bi("Waiting for the expert", "विशेषज्ञ के जवाब का इंतज़ार"))


def same(a: Value, b: Value) -> bool:
    if isinstance(a, bool) or isinstance(b, bool) or isinstance(a, str) or isinstance(b, str):
        return str(a).strip().lower() == str(b).strip().lower() and type(a) is type(b)
    return abs(a - b) <= SAME_WITHIN * max(abs(a), abs(b))


def distinct_values(fact: Fact) -> list[Value]:
    found: list[Value] = []
    for o in fact.active:
        if not any(same(o.value, v) for v in found):
            found.append(o.value)
    return found


def current_value(fact: Fact | None) -> Value | None:
    """The one value every live reading agrees on. None when there is none, or a conflict."""
    values = distinct_values(fact) if fact else []
    return values[0] if len(values) == 1 else None


def rule_values(session: Session, pack: Pack) -> dict[str, Any]:
    known: dict[str, Any] = {}
    for spec in pack.fields:
        if spec.type == "photo":
            known[spec.key] = session.photo_for(spec.key) is not None
        elif (value := current_value(session.facts.get(spec.key))) is not None:
            known[spec.key] = value
    return known


def evaluate(expr: str, names: dict[str, Any]) -> bool | None:
    """Runs a pack expression. None means it could not be checked yet."""
    if not expression_names(expr) <= set(names):
        return None
    try:
        evaluator = EvalWithCompoundTypes(names=names, functions=ALLOWED_FUNCTIONS)
        return bool(evaluator.eval(expr))
    except (InvalidExpression, ArithmeticError, TypeError, ValueError):
        return None


def required_fields(session: Session, pack: Pack) -> set[str]:
    names = rule_values(session, pack)
    needed = {f.key for f in pack.fields if f.required}
    for rule in pack.rules:
        if rule.type == "required" and (not rule.when or evaluate(rule.when, names)):
            needed.update(rule.fields)
    return needed


def sound_alikes(spec: FieldSpec, fact: Fact) -> list[Value]:
    """Other numbers a voice reading could have been."""
    latest = fact.active[-1] if fact.active else None
    if not latest or latest.source != "voice" or spec.type != "number":
        return []
    value = latest.value
    if isinstance(value, bool | str) or value != int(value) or len(fact.active) > 1:
        return []
    others = SOUND_ALIKE.get(int(value), ())
    return [value, *(float(n) for n in others)] if others else []


def _proof_gap(spec: FieldSpec, fact: Fact, session: Session) -> str | None:
    if spec.evidence_required == "photo" and not session.photo_for(spec.key):
        return "photo_missing"
    if spec.evidence_required == "audio" and not any(o.source == "voice" for o in fact.active):
        return "voice_missing"
    return None


def _doubts(spec: FieldSpec, fact: Fact) -> list[str]:
    """Reasons a captured value still needs the worker's yes."""
    if fact.confirmed:
        return []
    reasons: list[str] = []
    for o in fact.active:
        checks = {
            "low_confidence": o.confidence is not None and o.confidence < LOW_CONFIDENCE,
            "noisy": not o.audio_ok,
            "hedged": o.hedged,
            "unit_assumed": o.unit_assumed,
            "readings_differ": o.second_reading == "differs",
            "model_only": o.second_reading == "model_only",
            "ocr": o.source == "ocr",
        }
        reasons += [name for name, hit in checks.items() if hit and name not in reasons]
    if sound_alikes(spec, fact):
        reasons.append("sounds_alike")
    if spec.type in ("number", "date"):
        reasons.insert(0, "not_confirmed")
    return reasons


def _photo_trust(photo: Photo | None) -> tuple[Trust, list[str]]:
    if not photo:
        return "unresolved", ["missing"]
    if photo.problems:
        return "needs_confirmation", ["photo_flagged"]
    return "verified", ["photo_ok"]


def derive_trust(spec: FieldSpec, session: Session, failed: set[str]) -> tuple[Trust, list[str]]:
    fact = session.facts.get(spec.key)
    if fact and fact.cannot_provide:
        return "unresolved", ["cannot_provide"]
    if spec.type == "photo":
        trust, reasons = _photo_trust(session.photo_for(spec.key))
        return ("unresolved", ["rule_failed"]) if spec.key in failed else (trust, reasons)
    if not fact or not fact.active:
        return "unresolved", ["missing"]
    if len(distinct_values(fact)) > 1:
        return "unresolved", ["conflict"]
    if spec.key in failed:
        return "unresolved", ["rule_failed"]
    if gap := _proof_gap(spec, fact, session):
        return "unresolved", [gap]
    if doubts := _doubts(spec, fact):
        return "needs_confirmation", doubts
    return "verified", ["evidence_linked", *(["confirmed"] if fact.confirmed else [])]


def _issue(
    code: str,
    message: Bilingual,
    fix: Fix,
    field: str | None = None,
    warning: bool = False,
    key: str | None = None,
) -> Issue:
    return Issue(
        id=f"{code}:{key or field or 'record'}",
        code=code,
        severity="warning" if warning else "blocker",
        field=field,
        message=message,
        fix=fix,
    )


def rule_issues(session: Session, pack: Pack) -> tuple[list[Issue], set[str]]:
    """Runs pack rules. Also returns fields that take part in a failed error-level rule."""
    names = rule_values(session, pack)
    issues: list[Issue] = []
    failed: set[str] = set()
    for rule in pack.rules:
        broken = _broken_fields(rule, names, session)
        if broken is None:
            continue
        warning = rule.severity == "warning"
        fix = RETAKE if rule.type == "duplicate_photo" else SAY_AGAIN
        issues.append(
            _issue(rule.type, rule.message, fix, next(iter(broken), None), warning, rule.id)
        )
        if not warning:
            failed.update(broken)
    return issues, failed


def _broken_fields(rule: Rule, names: dict[str, Any], session: Session) -> list[str] | None:
    """Fields behind a broken rule, or None when it holds or cannot be checked yet."""
    if rule.type == "duplicate_photo":
        used_twice = [
            p.field
            for p in session.photos
            if p.accepted and not p.replaced and "duplicate" in p.problems
        ]
        return used_twice or None
    if rule.type == "required" or (rule.when and not evaluate(rule.when, names)):
        return None
    if rule.type == "range" and rule.range:
        low, high = rule.range.min, rule.range.max
        outside = [f for f in rule.fields if f in names and not _within(float(names[f]), low, high)]
        return outside or None
    if rule.expr and evaluate(rule.expr, names) is False:
        return rule.fields
    return None


def _within(value: float, low: float | None, high: float | None) -> bool:
    return (low is None or value >= low) and (high is None or value <= high)


def field_issues(spec: FieldSpec, session: Session, required: bool) -> list[Issue]:
    fact = session.facts.get(spec.key)
    label = spec.label
    if fact and fact.cannot_provide:
        reason = fact.cannot_provide
        return [
            _issue(
                "cannot_provide",
                bi(
                    f"{label.en} could not be collected: {reason}",
                    f"{label.hi} नहीं मिल सका: {reason}",
                ),
                SAY if spec.type != "photo" else TAKE,
                spec.key,
                warning=not required,
            )
        ]
    if spec.type == "photo" or (spec.evidence_required == "photo" and fact and fact.active):
        photo_problems = _photo_issues(spec, session, required)
        if spec.type == "photo":
            return photo_problems
        return photo_problems + _value_issues(spec, session, fact, required)
    return _value_issues(spec, session, fact, required)


def _photo_issues(spec: FieldSpec, session: Session, required: bool) -> list[Issue]:
    photo = session.photo_for(spec.key)
    if photo:
        return [
            _issue(
                p, msg.PHOTO_PROBLEMS[p], BLUR if p == "face_visible" else RETAKE, spec.key, True
            )
            for p in photo.problems
            if p != "duplicate"
        ]
    rejected = [p for p in session.photos if p.field == spec.key and not p.accepted]
    if rejected:
        problem = next(p for p in rejected[-1].problems if p in msg.REJECTING)
        return [_issue(problem, msg.PHOTO_PROBLEMS[problem], RETAKE, spec.key, not required)]
    if not required:
        return []
    en, hi = spec.label.en, spec.label.hi
    return [
        _issue("missing_photo", bi(f"{en}: photo missing", f"{hi}: फ़ोटो बाकी है"), TAKE, spec.key)
    ]


def _value_issues(
    spec: FieldSpec, session: Session, fact: Fact | None, required: bool
) -> list[Issue]:
    question = session.questions.get(spec.key)
    en, hi = spec.label.en, spec.label.hi
    if question:
        fix = CHOOSE if question.options else SAY_AGAIN
        text = msg.about(msg.QUESTIONS[question.kind], spec)
        return [_issue(question.kind, text, fix, spec.key, not required)]
    if not fact or not fact.active:
        missing = bi(f"{en} is missing", f"{hi} बाकी है")
        return [_issue("missing", missing, SAY, spec.key)] if required else []
    values = distinct_values(fact)
    if len(values) > 1:
        shown = [msg.show(spec, v) for v in values]
        text = bi(
            f"{en}: you gave {' and '.join(s.en for s in shown)}. Which is right?",
            f"{hi}: आपने {' और '.join(s.hi for s in shown)} बताया। सही कौन सा है?",
        )
        return [_issue("conflict", text, CHOOSE, spec.key)]
    issues = []
    value = values[0]
    if _out_of_range(spec, value):
        shown_value = msg.show(spec, value)
        text = bi(
            f"{en} of {shown_value.en} is outside the range in this task pack. Check it.",
            f"{hi} {shown_value.hi} इस टास्क पैक की सीमा से बाहर है। जाँच लें।",
        )
        issues.append(_issue("out_of_range", text, SAY_AGAIN, spec.key))
    if doubts := _doubts(spec, fact):
        reason = msg.REASONS[next((d for d in doubts if d != "not_confirmed"), doubts[0])]
        text = bi(f"{en} needs a check. {reason.en}.", f"{hi} जाँचना बाकी है। {reason.hi}।")
        fix = CHOOSE if "sounds_alike" in doubts else CONFIRM
        issues.append(_issue("unconfirmed", text, fix, spec.key))
    return issues


def _out_of_range(spec: FieldSpec, value: Value) -> bool:
    if not spec.range or isinstance(value, bool | str):
        return False
    return not _within(value, spec.range.min, spec.range.max)


def all_issues(session: Session, pack: Pack) -> list[Issue]:
    required = required_fields(session, pack)
    issues, _ = rule_issues(session, pack)
    for spec in pack.fields:
        issues += field_issues(spec, session, spec.key in required)
    for ticket in session.open_tickets:
        text = bi(
            f"“{ticket.question}” is with the {ticket.escalate_to.lower()}.",
            f"“{ticket.question}” का जवाब बाकी है ({ticket.escalate_to})।",
        )
        issues.append(_issue("open_escalation", text, WAIT, None, False, ticket.id))
    return sorted(issues, key=lambda i: i.severity != "blocker")


def fact_views(session: Session, pack: Pack) -> list[FactView]:
    _, failed = rule_issues(session, pack)
    outside = {
        f.key
        for f in pack.fields
        if (value := current_value(session.facts.get(f.key))) is not None
        and _out_of_range(f, value)
    }
    required = required_fields(session, pack)
    return [_fact_view(s, session, failed | outside, s.key in required) for s in pack.fields]


def _fact_view(spec: FieldSpec, session: Session, failed: set[str], required: bool) -> FactView:
    fact = session.facts.get(spec.key) or Fact(field=spec.key)
    photo = session.photo_for(spec.key)
    value: Value | None = current_value(fact)
    if spec.type == "photo":
        value = photo.id if photo else None
    trust, reasons = derive_trust(spec, session, failed)
    evidence = [o.evidence for o in fact.active]
    if photo:
        evidence.append(Evidence(type="photo", ref_id=photo.id))
    question = session.questions.get(spec.key)
    conflict = distinct_values(fact)
    options = question.options if question else conflict if len(conflict) > 1 else []
    if not options and not fact.confirmed:
        options = sound_alikes(spec, fact)
    before = session.values_at_return
    return FactView(
        field=spec.key,
        label=spec.label,
        type=spec.type,
        value=value,
        unit=spec.unit,
        display=msg.show(spec, value) if value is not None else None,
        trust=trust,
        trust_reasons=[msg.REASONS[r] for r in reasons],
        reason_codes=reasons,
        options=options,
        confirmed=fact.confirmed,
        evidence=evidence,
        history=fact.observations,
        cannot_provide=fact.cannot_provide,
        required=required,
        changed_since_return=bool(before) and before.get(spec.key) != value,
    )


def step_views(session: Session, pack: Pack, facts: list[FactView]) -> list[StepView]:
    by_field = {f.field: f for f in facts}
    blocked = {
        i.field
        for i in all_issues(session, pack)
        if i.severity == "blocker" and i.code not in ("missing", "missing_photo", "unconfirmed")
    }
    views = []
    for step in pack.steps:
        own = [by_field[f.key] for f in step.fields]
        views.append(StepView(id=step.id, title=step.title, status=_step_status(own, blocked)))
    return views


def _step_status(facts: list[FactView], blocked: set[str | None]) -> StepStatus:
    touched = [f for f in facts if f.value is not None or f.options or f.cannot_provide]
    if any(f.field in blocked for f in facts):
        return "BLOCKED"
    if not touched:
        return "PENDING"
    if any(f.trust == "needs_confirmation" for f in touched):
        return "NEEDS_CONFIRMATION"
    needed = [f for f in facts if f.required] or touched
    return "COMPLETE" if all(f.trust == "verified" for f in needed) else "CAPTURED"


INCONSISTENT = {"conflict", "formula", "consistency", "duplicate_photo", "range", "out_of_range"}


def record_status(session: Session, issues: list[Issue]) -> RecordStatus:
    """Only four answers exist. None of them says anything about safety or quality."""
    if session.open_tickets:
        return "needs_expert_review"
    blockers = [i for i in issues if i.severity == "blocker"]
    if any(i.code in INCONSISTENT for i in blockers):
        return "inconsistent"
    return "incomplete" if blockers else "complete"
