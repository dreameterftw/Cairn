"""Decides what to ask the worker next."""

from cairn import messages as msg
from cairn.messages import bi
from cairn.models import FactView, Prompt, Session
from cairn.pack import Bilingual, Pack, Step


def next_prompt(session: Session, pack: Pack, facts: list[FactView]) -> Prompt:
    """Finishes one step at a time: settle doubts first, then ask for what is missing."""
    by_field = {f.field: f for f in facts}
    for step in _ordered_steps(session, pack):
        own = [by_field[f.key] for f in step.fields]
        prompt = _settle_prompt(step, own, session, pack) or _missing_prompt(
            step, own, session, pack
        )
        if prompt:
            return prompt
    return Prompt(
        kind="done",
        text=bi(
            "That is everything I need to ask. Check the report before you send it.",
            "मुझे इतना ही पूछना था। भेजने से पहले रिपोर्ट देख लें।",
        ),
    )


def _ordered_steps(session: Session, pack: Pack) -> list[Step]:
    """A returned record starts with the items the reviewer sent back."""
    returned = set(session.returned_fields)
    return sorted(pack.steps, key=lambda s: not (returned & {f.key for f in s.fields}))


def _settle_prompt(
    step: Step, facts: list[FactView], session: Session, pack: Pack
) -> Prompt | None:
    for f in facts:
        if f.options:
            return _choose(step, f, session, pack)
    waiting = [
        f
        for f in facts
        if f.value is not None and not f.confirmed and f.type != "photo" and _needs_yes(f)
    ]
    if not waiting:
        return None
    shown = [(f.label, f.display) for f in waiting if f.display]
    en = ", ".join(f"{label.en.lower()} {d.en}" for label, d in shown)
    hi = ", ".join(f"{label.hi} {d.hi}" for label, d in shown)
    return Prompt(
        kind="confirm",
        step_id=step.id,
        fields=[f.field for f in waiting],
        text=bi(f"I heard {en}. Correct?", f"मैंने सुना: {hi}। सही है?"),
    )


def _needs_yes(f: FactView) -> bool:
    if {"missing", "conflict", "cannot_provide"} & set(f.reason_codes):
        return False
    if f.type in ("number", "date"):
        return True
    return f.trust == "needs_confirmation"


def _choose(step: Step, f: FactView, session: Session, pack: Pack) -> Prompt:
    question = session.questions.get(f.field)
    spec = pack.field(f.field)
    if question or f.value is None:
        text = msg.about(msg.QUESTIONS["ambiguous"], spec)
    else:
        text = bi(
            f"Numbers can sound alike. Which one is the {f.label.en.lower()}?",
            f"कुछ नंबर एक जैसे सुनाई देते हैं। {f.label.hi} कौन सा है?",
        )
    return Prompt(kind="choose", step_id=step.id, fields=[f.field], text=text, options=f.options)


def _missing_prompt(
    step: Step, facts: list[FactView], session: Session, pack: Pack
) -> Prompt | None:
    open_items = [f for f in facts if f.required and not f.cannot_provide]
    values = [f for f in open_items if f.value is None and f.type != "photo"]
    if values:
        return _ask(step, facts, values, session, pack)
    for f in open_items:
        spec = pack.field(f.field)
        if spec.evidence_required == "photo" and not session.photo_for(f.field):
            return Prompt(
                kind="photo",
                step_id=step.id,
                fields=[f.field],
                hint=spec.capture_hint,
                text=_photo_text(step, f.label, spec.type == "photo" and len(facts) == 1),
            )
    return None


def _photo_text(step: Step, label: Bilingual, only_item: bool) -> Bilingual:
    if only_item:
        return step.prompts
    return bi(f"Take a photo: {label.en.lower()}.", f"फ़ोटो लें: {label.hi}।")


def _ask(
    step: Step, facts: list[FactView], missing: list[FactView], session: Session, pack: Pack
) -> Prompt:
    fields = [f.field for f in missing]
    question = session.questions.get(fields[0])
    spec = pack.field(fields[0])
    untouched = not any(f.value is not None for f in facts)
    if question:
        text = msg.about(msg.QUESTIONS[question.kind], spec)
    elif spec.ask and len(missing) == 1:
        text = spec.ask
    elif untouched:
        text = step.prompts
    else:
        en = ", ".join(f.label.en.lower() for f in missing)
        hi = ", ".join(f.label.hi for f in missing)
        text = bi(f"I still need the {en}.", f"अभी बाकी है: {hi}।")
    return Prompt(kind="ask", step_id=step.id, fields=fields, text=text, hint=spec.capture_hint)
