"""Task pack schema and loader. All task knowledge lives in packs."""

import ast
import re
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

import yaml
from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from cairn.quantities import CANONICAL

FieldType = Literal["number", "text", "enum", "bool", "date", "photo"]
Key = Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,39}$")]
ALLOWED_FUNCTIONS = {"abs": abs, "min": min, "max": max, "round": round}
VERDICT_WORDS = re.compile(
    r"\b(is safe|are safe|unsafe|approved|compliant|certified)\b|सुरक्षित है|मंज़ूर है", re.I
)
DEFAULT_AUTHORITY = Path(__file__).parent / "defaults" / "authority.yaml"


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Bilingual(Model):
    en: str
    hi: str


class NumberRange(Model):
    min: float | None = None
    max: float | None = None


class Option(Model):
    value: str
    label: Bilingual
    synonyms: list[str] = []


class FieldSpec(Model):
    key: Key
    label: Bilingual
    type: FieldType
    unit: str | None = None
    required: bool = True
    synonyms: list[str] = []
    range: NumberRange | None = None
    options: list[Option] = []
    pattern: str | None = None
    evidence_required: Literal["audio", "photo", "either", "none"] = "either"
    ask: Bilingual | None = None
    capture_hint: Bilingual | None = None
    ocr: bool = False


class Step(Model):
    id: Key
    title: Bilingual
    prompts: Bilingual
    fields: list[FieldSpec] = Field(min_length=1)
    ordered_groups: list[list[Key]] = []
    """Fields that may be spoken as a bare list, such as "12 by 3 by 0.2"."""


class Rule(Model):
    id: Key
    type: Literal["required", "range", "consistency", "formula", "duplicate_photo"]
    fields: list[Key] = []
    expr: str | None = None
    when: str | None = None
    range: NumberRange | None = None
    severity: Literal["error", "warning"] = "error"
    message: Bilingual


class AuthorityRule(Model):
    id: Key
    patterns: list[str] = Field(min_length=1)
    category: Literal["safety", "engineering", "medical", "legal", "financial", "general"]
    refusal: Bilingual
    escalate_to: str
    urgent: bool = False
    """Someone may be in danger. Shown first to reviewers."""


class Pack(Model):
    id: Key
    version: str = "1"
    title: Bilingual
    description: Bilingual
    synthetic_notice: str | None = None
    languages: list[Literal["en", "hi", "hinglish"]] = ["en", "hi", "hinglish"]
    photo_max_age_hours: float | None = None
    steps: list[Step] = Field(min_length=1)
    rules: list[Rule] = []
    authority_rules: list[AuthorityRule] = []

    @model_validator(mode="after")
    def _check_references(self) -> "Pack":
        keys = [f.key for f in self.fields]
        _no_repeats("field key", keys)
        _no_repeats("step id", [s.id for s in self.steps])
        _no_repeats("rule id", [r.id for r in self.rules])
        for f in self.fields:
            _check_field(f)
        for step in self.steps:
            own = {f.key for f in step.fields}
            for group in step.ordered_groups:
                _known(group, own, f"ordered_groups in step '{step.id}'")
        for rule in self.rules:
            _check_rule(rule, set(keys))
        for authority in self.authority_rules:
            for pattern in authority.patterns:
                _check_regex(pattern, f"authority rule '{authority.id}'")
        return self

    @property
    def fields(self) -> list[FieldSpec]:
        return [f for s in self.steps for f in s.fields]

    def field(self, key: str) -> FieldSpec:
        return next(f for f in self.fields if f.key == key)

    def has(self, key: str) -> bool:
        return any(f.key == key for f in self.fields)

    def step_of(self, key: str) -> Step:
        return next(s for s in self.steps if any(f.key == key for f in s.fields))


def _no_repeats(what: str, values: list[str]) -> None:
    repeated = {v for v in values if values.count(v) > 1}
    if repeated:
        raise ValueError(f"{what} used more than once: {', '.join(sorted(repeated))}")


def _known(names: list[str], known: set[str], where: str) -> None:
    missing = [n for n in names if n not in known]
    if missing:
        raise ValueError(f"{where} refers to unknown field: {', '.join(missing)}")


def _check_regex(pattern: str, where: str) -> None:
    try:
        re.compile(pattern)
    except re.error as err:
        raise ValueError(f"{where} has an invalid pattern '{pattern}': {err}") from err


def _check_field(f: FieldSpec) -> None:
    if f.type == "enum" and len(f.options) < 2:
        raise ValueError(f"field '{f.key}' is an enum and needs at least two options")
    if f.range and f.type != "number":
        raise ValueError(f"field '{f.key}' has a range but is not a number")
    if f.pattern:
        _check_regex(f.pattern, f"field '{f.key}'")


def expression_names(expr: str) -> set[str]:
    """Field names used by an expression. Rejects anything beyond plain arithmetic."""
    try:
        tree = ast.parse(expr, mode="eval")
    except SyntaxError as err:
        raise ValueError(f"expression '{expr}' is not valid: {err.msg}") from err
    allowed = (
        ast.Expression,
        ast.BoolOp,
        ast.BinOp,
        ast.UnaryOp,
        ast.Compare,
        ast.Call,
        ast.Name,
        ast.Constant,
        ast.Load,
        ast.And,
        ast.Or,
        ast.Not,
        ast.Add,
        ast.Sub,
        ast.Mult,
        ast.Div,
        ast.USub,
        ast.Eq,
        ast.NotEq,
        ast.Lt,
        ast.LtE,
        ast.Gt,
        ast.GtE,
        ast.IfExp,
    )
    for node in ast.walk(tree):
        if not isinstance(node, allowed):
            raise ValueError(f"expression '{expr}' uses {type(node).__name__}, not allowed")
        if isinstance(node, ast.Call) and not isinstance(node.func, ast.Name):
            raise ValueError(f"expression '{expr}' calls something that is not a named function")
    called = {
        n.func.id
        for n in ast.walk(tree)
        if isinstance(n, ast.Call) and isinstance(n.func, ast.Name)
    }
    if called - set(ALLOWED_FUNCTIONS):
        raise ValueError(f"expression '{expr}' calls unknown function")
    return {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)} - called


def _check_rule(rule: Rule, keys: set[str]) -> None:
    where = f"rule '{rule.id}'"
    _known(rule.fields, keys, where)
    if rule.type in ("consistency", "formula") and not rule.expr:
        raise ValueError(f"{where} needs an expr")
    if rule.type in ("required", "range") and not rule.fields:
        raise ValueError(f"{where} needs fields")
    if rule.type == "range" and not rule.range:
        raise ValueError(f"{where} needs a range")
    for expr in filter(None, (rule.expr, rule.when)):
        _known(sorted(expression_names(expr)), keys, where)


class PackProblem(BaseModel):
    level: Literal["error", "warning"]
    where: str
    message: str


class PackReport(BaseModel):
    pack: Pack | None
    problems: list[PackProblem]

    @property
    def ok(self) -> bool:
        return self.pack is not None


@lru_cache
def default_authority_rules() -> tuple[AuthorityRule, ...]:
    raw = yaml.safe_load(DEFAULT_AUTHORITY.read_text(encoding="utf-8"))
    return tuple(AuthorityRule.model_validate(r) for r in raw["authority_rules"])


def check_pack(source: str) -> PackReport:
    """Parses pack YAML and reports every problem in plain language."""
    try:
        raw = yaml.safe_load(source)
    except yaml.YAMLError as err:
        mark = getattr(err, "problem_mark", None)
        where = f"line {mark.line + 1}" if mark else "file"
        problem = getattr(err, "problem", None) or "could not be read as YAML"
        return PackReport(
            pack=None, problems=[PackProblem(level="error", where=where, message=problem)]
        )
    if not isinstance(raw, dict):
        message = "A pack must be a YAML mapping with id, title and steps"
        return PackReport(
            pack=None, problems=[PackProblem(level="error", where="file", message=message)]
        )
    try:
        pack = Pack.model_validate(raw)
    except ValidationError as err:
        problems = [
            PackProblem(
                level="error",
                where=".".join(str(p) for p in e["loc"]) or "pack",
                message=e["msg"].removeprefix("Value error, "),
            )
            for e in err.errors()
        ]
        return PackReport(pack=None, problems=problems)
    return PackReport(pack=pack, problems=_advice(pack))


def _advice(pack: Pack) -> list[PackProblem]:
    """Things that load but will make the pack weaker in the field."""
    notes: list[tuple[str, str]] = []
    for f in pack.fields:
        if f.type in ("number", "bool", "date") and not f.synonyms:
            notes.append((f.key, "No synonyms, so it is only heard when asked for directly"))
        if f.type == "number" and f.unit and f.unit not in CANONICAL:
            notes.append((f.key, f"Unit '{f.unit}' is shown but cannot be converted"))
        if f.type == "number" and not f.range:
            notes.append((f.key, "No range, so an implausible value will not be flagged"))
        if f.type == "photo" and not f.capture_hint:
            notes.append((f.key, "No capture_hint, so the worker is not told what to show"))
    for rule in pack.rules:
        if VERDICT_WORDS.search(f"{rule.message.en} {rule.message.hi}"):
            notes.append((rule.id, "Message sounds like a verdict. Describe the mismatch instead"))
    if not pack.authority_rules:
        notes.append(("authority_rules", "None supplied. Only the built-in limits will apply"))
    return [PackProblem(level="warning", where=w, message=m) for w, m in notes]


def load_packs(folder: Path) -> dict[str, tuple[Pack, str]]:
    """Loads every pack in a folder. A broken pack stops startup with its problems listed."""
    packs: dict[str, tuple[Pack, str]] = {}
    for path in sorted(folder.glob("*.yaml")):
        source = path.read_text(encoding="utf-8")
        report = check_pack(source)
        if report.pack is None:
            details = "; ".join(f"{p.where}: {p.message}" for p in report.problems)
            raise ValueError(f"{path.name}: {details}")
        packs[report.pack.id] = (report.pack, source)
    return packs
