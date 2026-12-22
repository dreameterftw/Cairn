"""Turns a plain checklist into a draft pack. Deterministic, and always meant to be edited."""

import csv
import io
import re
from typing import Any

import yaml

from cairn.pack import FieldSpec, Pack
from cairn.quantities import CANONICAL, UNITS
from cairn.text import word_key

HEADER = """# DRAFT made from a checklist. Check every line before using it.
# Lines marked "translate" still need Hindi. Ranges, rules and authority limits are
# never guessed, so add them if the task needs them.
"""
_BULLET = re.compile(r"^\s*(?:[-*•▪☐□]|\[\s?\]|\(?\d{1,2}[.)]|[a-z][.)])\s*", re.I)
_PARENS = re.compile(r"\(([^)]*)\)")
_PHOTO = re.compile(r"\b(photo|picture|image|snap)\b", re.I)
_DATE = re.compile(r"\bdate\b", re.I)
_YES_NO = re.compile(r"\?$|^(is|are|did|does|has|have|was|were)\b|\byes ?/ ?no\b", re.I)
_NUMBER = re.compile(
    r"\b(number|no\. of|count|how many|reading|temperature|pressure|length|width|depth|height|"
    r"weight|volume|voltage|current|quantity|thickness|distance|level)\b",
    re.I,
)
_OPTIONAL = re.compile(r"\b(optional|if any|if applicable)\b", re.I)


class DraftError(Exception):
    pass


def draft_pack(text: str, title: str, library: list[Pack]) -> str:
    """Builds pack YAML from pasted lines or CSV with a "label" or "item" column."""
    groups = _from_csv(text) or _from_lines(text)
    if not groups:
        raise DraftError("Paste at least one checklist item, one per line")
    known = {word_key(f.label.en.lower()): f for pack in library for f in pack.fields}
    used: set[str] = set()
    steps = []
    for name, items in groups:
        fields = [_field(item, known, used) for item in items]
        labels = ", ".join(f["label"]["en"].lower() for f in fields)
        steps.append(
            {
                "id": _key(name, used, "step"),
                "title": _both(name),
                "prompts": _both(f"Please tell me or show me: {labels}."),
                "fields": fields,
            }
        )
    pack = {
        "id": _key(title, set(), "task"), "title": _both(title),
        "description": _both(f"Draft pack for {title}."), "languages": ["en", "hi", "hinglish"],
        "steps": steps, "rules": [], "authority_rules": [],
    }  # fmt: skip
    return HEADER + yaml.safe_dump(pack, allow_unicode=True, sort_keys=False, width=100)


def _from_csv(text: str) -> list[tuple[str, list[dict[str, str]]]]:
    rows = list(csv.DictReader(io.StringIO(text.strip())))
    names = {n.strip().lower() for n in (rows[0] if rows else {}) if n}
    if not names & {"label", "item", "field"} or len(names) < 2:
        return []
    groups: dict[str, list[dict[str, str]]] = {}
    for row in rows:
        clean = {k.strip().lower(): (v or "").strip() for k, v in row.items() if isinstance(k, str)}
        label = clean.get("label") or clean.get("item") or clean.get("field")
        if label:
            groups.setdefault(clean.get("step") or label, []).append({**clean, "label": label})
    return list(groups.items())


def _from_lines(text: str) -> list[tuple[str, list[dict[str, str]]]]:
    groups: list[tuple[str, list[dict[str, str]]]] = []
    heading: str | None = None
    for raw in text.splitlines():
        line = _BULLET.sub("", raw).strip()
        if not line:
            continue
        if line.endswith(":"):
            heading = line[:-1].strip()
            groups.append((heading, []))
        elif heading:
            groups[-1][1].append({"label": line})
        else:
            groups.append((_PARENS.sub("", line).strip(" ?.:"), [{"label": line}]))
    return [(name, items) for name, items in groups if items]


def _field(item: dict[str, str], known: dict[str, FieldSpec], used: set[str]) -> dict[str, Any]:
    raw = item["label"]
    inside = [p.strip() for p in _PARENS.findall(raw)]
    label = _OPTIONAL.sub("", _PARENS.sub("", raw)).strip(" ?.:,-")
    unit = item.get("unit") or next((p for p in inside if _unit(p)), "")
    options: list[str] = next(
        (p.split("/") for p in inside if "/" in p and not _YES_NO.search(p)), []
    )
    match = known.get(word_key(label.lower()))
    kind = item.get("type") or (
        match.type if match and not options else _guess_type(raw, unit, options)
    )
    field: dict[str, Any] = {
        "key": _key(label, used, "item"),
        "label": {"en": label, "hi": match.label.hi if match else f"{label} (translate)"},
        "type": kind,
    }
    if canonical := (_unit(unit) or unit or (match.unit if match else None)):
        field["unit"] = canonical
    if _OPTIONAL.search(raw) or item.get("required", "").lower() in {"no", "n", "false", "0"}:
        field["required"] = False
    if kind == "enum":
        field["options"] = [
            {"value": _key(o, set(), "option"), "label": _both(o.strip()), "synonyms": [o.strip()]}
            for o in options
        ]
    if kind == "photo":
        field["evidence_required"] = "photo"
    else:
        field["synonyms"] = match.synonyms if match else [label.lower()]
    return field


def _guess_type(raw: str, unit: str, options: list[str]) -> str:
    if len(options) > 1:
        return "enum"
    checks = [
        ("photo", _PHOTO.search(raw)), ("number", unit), ("date", _DATE.search(raw)),
        ("bool", _YES_NO.search(raw)), ("number", _NUMBER.search(raw)),
    ]  # fmt: skip
    return next((name for name, hit in checks if hit), "text")


def _unit(text: str) -> str | None:
    word = text.strip().lower()
    symbols = {name.lower(): name for name in CANONICAL}
    found = UNITS.get(word) or UNITS.get(word_key(word))
    return symbols.get(word) or (found[0] if found else None)


def _key(text: str, used: set[str], fallback: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "_", text.lower()).strip("_")[:32]
    base = base if base[:1].isalpha() else f"{fallback}_{base}".strip("_")
    key, n = base, 2
    while key in used:
        key, n = f"{base}_{n}", n + 1
    used.add(key)
    return key


def _both(text: str) -> dict[str, str]:
    return {"en": text, "hi": f"{text} (translate)"}
