"""Rule-based extraction. Every candidate carries the exact words it came from."""

import re
from datetime import date, timedelta
from typing import Literal

from pydantic import BaseModel

from cairn.models import Question, Value
from cairn.pack import FieldSpec, Pack
from cairn.quantities import Quantity, convert, dimension_of, parse_quantities
from cairn.text import Token, has_phrase, phrase_spans, shadow, tokenize

CORRECTIONS = [
    "nahi",
    "nahin",
    "nhi",
    "no",
    "sorry",
    "galat",
    "actually",
    "matlab",
    "balki",
    "correction",
    "नहीं",
    "नही",
    "गलत",
    "ग़लत",
    "सॉरी",
    "मतलब",
    "बल्कि",
    "galti",
    "wait",
    "make that",
    "i mean",
    "rather",
    "scratch that",
    "गलती",
    "ruko",
    "रुको",
    "hold on",
    "ek second",
    "एक सेकंड",
    "ग़लती",
]
NEGATIONS = [
    "without",
    "haven t",
    "hasn t",
    "isn t",
    "wasn t",
    "don t",
    "nahi",
    "nahin",
    "nhi",
    "no",
    "not",
    "didn t",
    "नहीं",
    "नही",
    "never",
]
AFFIRMATIONS = [
    "haan",
    "han",
    "ha",
    "haa",
    "yes",
    "yeah",
    "done",
    "kiya",
    "washed",
    "dhoya",
    "dho diya",
    "raha",
    "rahi",
    "रहा",
    "रही",
    "धोया",
    "धो दिया",
    "क्लीन",
    "kar diya",
    "ho gaya",
    "clean",
    "cleaned",
    "saaf",
    "dikha",
    "seen",
    "found",
    "hai",
    "tha",
    "present",
    "हाँ",
    "हां",
    "किया",
    "हो गया",
    "साफ",
    "साफ़",
    "दिखा",
    "है",
    "था",
]
HEDGES = [
    "shayad",
    "lagbhag",
    "karib",
    "kareeb",
    "andaza",
    "andaaza",
    "approx",
    "approximately",
    "around",
    "about",
    "maybe",
    "roughly",
    "hoga",
    "शायद",
    "लगभग",
    "करीब",
    "क़रीब",
    "अंदाज़ा",
    "अंदाजन",
    "होगा",
]
UNKNOWN = [
    "pata nahi",
    "nahi pata",
    "maloom nahi",
    "don t know",
    "do not know",
    "not sure",
    "not measured",
    "naapa nahi",
    "napa nahi",
    "nahi naapa",
    "पता नहीं",
    "मालूम नहीं",
    "नहीं पता",
    "नापा नहीं",
]
INEXACT = [
    "se zyada",
    "se jyada",
    "se kam",
    "se thoda",
    "se upar",
    "se neeche",
    "more than",
    "less than",
    "at least",
    "at most",
    "something",
    "over",
    "under",
    "kam se kam",
    "से ज़्यादा",
    "से ज्यादा",
    "से कम",
    "से थोड़ा",
    "से ऊपर",
    "से नीचे",
    "कम से कम",
]
YES_ONLY = [
    "haan",
    "han",
    "ha",
    "haa",
    "yes",
    "yeah",
    "yep",
    "correct",
    "right",
    "sahi",
    "theek",
    "thik",
    "ok",
    "okay",
    "bilkul",
    "ji",
    "हाँ",
    "हां",
    "जी",
    "सही",
    "ठीक",
    "बिल्कुल",
]
NO_ONLY = [
    "nahi",
    "nahin",
    "nhi",
    "no",
    "nope",
    "wrong",
    "galat",
    "incorrect",
    "नहीं",
    "नही",
    "गलत",
    "ग़लत",
]
FILLER = ["hai", "h", "he", "it", "is", "that", "that s", "s", "है"]
SEPARATORS = {"x", "×", "*", "by", "into", "guna", "गुणा", "बाय", "बाई"}
NEAR_WORDS = 5
BREAKS = {",", ";", "।", ".", "?", "!", "\n"}
TODAY = ["aaj", "today", "आज"]
YESTERDAY = ["yesterday"]
KAL = ["kal", "कल"]  # means both "yesterday" and "tomorrow"
_DATE = re.compile(r"\b(\d{4})-(\d{1,2})-(\d{1,2})\b|\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b")


class Candidate(BaseModel):
    field: str
    value: Value
    unit: str | None = None
    quote: str
    start: int
    end: int
    hedged: bool = False
    unit_assumed: bool = False
    corrected_from: list[Value] = []


class Extraction(BaseModel):
    candidates: list[Candidate] = []
    questions: list[Question] = []
    says_unknown: bool = False


class _Mention(BaseModel):
    field: str
    start: int
    end: int


class _Run(BaseModel):
    """A stretch of speech in which mentions and numbers belong together."""

    start: int
    end: int


def quote_in(text: str, quote: str) -> bool:
    return bool(quote.strip()) and shadow(quote.strip()) in shadow(text)


def yes_or_no(text: str) -> Literal["yes", "no"] | None:
    """Reads a reply that is only a yes or a no. Anything longer returns None."""
    tokens = [t for t in tokenize(text) if t.kind != "sym"]
    if not tokens or len(tokens) > 5:
        return None
    covered = {"yes": YES_ONLY, "no": NO_ONLY}
    only: dict[str, bool] = {}
    for name, words in covered.items():
        spans = phrase_spans(text, [*words, *FILLER])
        only[name] = has_phrase(text, words) and all(
            any(s <= t.start and t.end <= e for s, e in spans) for t in tokens
        )
    if only["no"]:
        return "no"
    return "yes" if only["yes"] else None


def starts_with_correction(text: str) -> bool:
    spans = phrase_spans(text, CORRECTIONS)
    return bool(spans) and not text[: spans[0][0]].strip(" ,.")


def extract(
    text: str,
    pack: Pack,
    expected: list[str],
    today: date | None = None,
    is_question: bool = False,
) -> Extraction:
    """Finds field values in one utterance. `expected` lists the fields being asked for.

    A question sent to an expert (`is_question`) can carry values, but the question itself
    must never be stored as the answer to a text field.
    """
    known = _blank_unknown(text)
    if known != text:
        rest = extract(known, pack, expected, today, is_question=True) if known.strip() else None
        found = rest is not None and bool(rest.candidates or rest.questions)
        return rest if rest and found else Extraction(says_unknown=True)
    result = Extraction()
    blocked = _read_patterns(text, pack, result)
    mentions = _find_mentions(text, pack)
    _read_numbers(text, pack, expected, mentions, blocked, result)
    _read_choices(text, pack, expected, mentions, result)
    _read_dates(text, pack, expected, mentions, result, today or date.today())
    is_correction = starts_with_correction(text)  # "nahi, 14" is about an earlier value
    if not is_question and not is_correction and not text.rstrip().endswith("?"):
        _read_free_text(text, pack, expected, result)
    return _question_disagreements(result)


def _blank_unknown(text: str) -> str:
    """Blanks out clauses such as "return abhi naapa nahi". Offsets stay the same."""
    edges = [0, *(t.end for t in tokenize(text) if t.kind == "sym" and t.text in BREAKS), len(text)]
    for start, end in zip(edges, edges[1:], strict=False):
        if has_phrase(text[start:end], UNKNOWN):
            text = text[:start] + " " * (end - start) + text[end:]
    return text


def _question_disagreements(result: Extraction) -> Extraction:
    """One field given two values in separate sentences is a question, not a fact."""
    for field in {c.field for c in result.candidates}:
        said = [c for c in result.candidates if c.field == field]
        if len({c.value for c in said}) > 1:
            options = [c.value for c in said]
            quote = " / ".join(c.quote for c in said)
            result.questions.append(
                Question(field=field, kind="ambiguous", options=options, quote=quote)
            )
            result.candidates = [c for c in result.candidates if c.field != field]
    return result


def _find_mentions(text: str, pack: Pack) -> list[_Mention]:
    found = [
        _Mention(field=f.key, start=s, end=e)
        for f in pack.fields
        if f.type != "photo"
        for s, e in phrase_spans(text, f.synonyms)
    ]
    found.sort(key=lambda m: (m.start, -(m.end - m.start)))
    kept: list[_Mention] = []
    for m in found:
        if not kept or m.start >= kept[-1].end:
            kept.append(m)
    return kept


def _read_patterns(text: str, pack: Pack, result: Extraction) -> list[tuple[int, int]]:
    """Text fields with a pattern. Their spans are off limits to the number reader."""
    spans = []
    for f in pack.fields:
        match = re.search(f.pattern, text, re.I) if f.type == "text" and f.pattern else None
        if match:
            group = 1 if match.re.groups else 0
            spans.append(match.span())
            result.candidates.append(
                Candidate(
                    field=f.key,
                    value=match.group(group).strip().upper(),
                    quote=match.group(),
                    start=match.start(),
                    end=match.end(),
                )
            )
    return spans


def _runs(text: str, mentions: list[_Mention], quantities: list[Quantity]) -> list[_Run]:
    cuts = [t for t in tokenize(text) if t.kind == "sym" and t.text in BREAKS]
    edges = [0, *(t.end for t in cuts), len(text)]
    runs: list[_Run] = []
    for start, end in zip(edges, edges[1:], strict=False):
        if not text[start:end].strip():
            continue
        clause = _Run(start=start, end=end)
        if runs and _continues(text, runs[-1], clause, mentions, quantities):
            runs[-1].end = end
        else:
            runs.append(clause)
    return runs


def _continues(
    text: str, previous: _Run, clause: _Run, mentions: list[_Mention], quantities: list[Quantity]
) -> bool:
    said = [q.end for q in quantities if previous.start <= q.start < previous.end]
    taken_back = bool(said) and has_phrase(text[max(said) : previous.end], CORRECTIONS)
    known = {m.field for m in mentions if previous.start <= m.start < previous.end}
    named = {m.field for m in mentions if clause.start <= m.start < clause.end}
    if named:
        return taken_back and named <= known
    says_nothing_else = not any(clause.start <= q.start < clause.end for q in quantities)
    if says_nothing_else and has_phrase(text[clause.start : clause.end], CORRECTIONS):
        return True
    before = [m for m in mentions if previous.start <= m.start < previous.end]
    waiting = (
        bool(before)
        and not any(before[-1].end <= q.start < previous.end for q in quantities)
        and not any(previous.start <= q.start < before[-1].start for q in quantities)
    )
    return waiting or taken_back or starts_with_correction(text[clause.start :])


def _read_numbers(
    text: str,
    pack: Pack,
    expected: list[str],
    mentions: list[_Mention],
    blocked: list[tuple[int, int]],
    result: Extraction,
) -> None:
    numeric = {f.key for f in pack.fields if f.type == "number"}
    quantities = [
        q for q in parse_quantities(text) if not any(s <= q.start < e for s, e in blocked)
    ]
    quantities, mentions = _settle_overlaps(text, pack, quantities, mentions)
    spoken = [m for m in mentions if m.field in numeric]
    for run in _runs(text, mentions, quantities):
        inside = [q for q in quantities if run.start <= q.start < run.end]
        named = [m for m in spoken if run.start <= m.start < run.end]
        others = [m for m in mentions if run.start <= m.start < run.end and m not in named]
        if not inside:
            continue
        if named:
            for mention, group in _merge_repeats(_assign(text, named, inside)):
                _settle(text, run, pack.field(mention.field), group, mention.start, result)
        elif not others and not _read_list(text, run, pack, expected, inside, result):
            _read_expected(text, run, pack, expected, inside, result)


def _settle_overlaps(
    text: str, pack: Pack, quantities: list[Quantity], mentions: list[_Mention]
) -> tuple[list[Quantity], list[_Mention]]:
    """One word can be a number and a field: "chauda" is wide, "chaudah" is fourteen."""

    def is_field_word(q: Quantity, m: _Mention) -> bool:
        spelled = shadow(text[m.start : m.end]) in pack.field(m.field).synonyms
        return spelled and q.unit is None

    clashes = [(q, m) for q in quantities for m in mentions if q.start < m.end and m.start < q.end]
    words = [q for q, m in clashes if is_field_word(q, m)]
    numbers = [m for q, m in clashes if not is_field_word(q, m)]
    return [q for q in quantities if q not in words], [m for m in mentions if m not in numbers]


def _assign(
    text: str, mentions: list[_Mention], quantities: list[Quantity]
) -> list[tuple[_Mention, list[Quantity]]]:
    """Pairs each mention with the numbers said after it, or before it when numbers come first."""
    number_first = quantities[0].start < mentions[0].start
    groups: list[list[Quantity]] = [[] for _ in mentions]
    for q in quantities:
        after = [i for i, m in enumerate(mentions) if m.start > q.start]
        before = [i for i, m in enumerate(mentions) if m.end <= q.start]
        index = (after or before) if number_first else (before or after)
        groups[index[0] if index is after else index[-1]].append(q)
    for i in range(1, len(mentions)):
        previous = groups[i - 1]
        if not groups[i] and len(previous) > 1:
            touching = not text[previous[-1].end : mentions[i].start].strip()
            if touching:
                groups[i].append(previous.pop())
    return [(m, g) for m, g in zip(mentions, groups, strict=True) if g]


def _merge_repeats(
    pairs: list[tuple[_Mention, list[Quantity]]],
) -> list[tuple[_Mention, list[Quantity]]]:
    """Two words for one field ("crew do teen log") must share their numbers."""
    merged: dict[str, tuple[_Mention, list[Quantity]]] = {}
    for mention, group in pairs:
        first, numbers = merged.get(mention.field, (mention, []))
        merged[mention.field] = (first, [*numbers, *group])
    return list(merged.values())


def _settle(
    text: str, run: _Run, spec: FieldSpec, group: list[Quantity], anchor: int, result: Extraction
) -> None:
    """Decides which number a field gets, or asks when that is not clear."""
    solid = [q for q in group if not q.weak] or group
    usable = [(q, v) for q in solid if (v := _in_field_unit(q, spec)) is not None]
    quote = text[min(anchor, group[0].start) : group[-1].end]
    if not usable:
        result.questions.append(Question(field=spec.key, kind="unit_mismatch", quote=quote))
        return
    corrected: list[Value] = []
    if len(usable) > 1:
        gaps = [text[a.end : b.start] for (a, _), (b, _) in zip(usable, usable[1:], strict=False)]
        fixes = [i for i, gap in enumerate(gaps) if has_phrase(gap, CORRECTIONS)]
        if fixes:
            corrected = [v for _, v in usable[: fixes[-1] + 1]]
            usable = usable[fixes[-1] + 1 :]
    with_unit = [pair for pair in usable if pair[0].unit]
    if len(usable) > 1 and len(with_unit) == 1:
        usable = with_unit
    if len({v for _, v in usable}) > 1:
        options: list[Value] = [v for _, v in usable]
        result.questions.append(
            Question(field=spec.key, kind="ambiguous", options=options, quote=quote)
        )
        return
    quantity, value = usable[-1]
    if _is_negated(text, quantity, run):
        result.questions.append(Question(field=spec.key, kind="negated", quote=quote))
        return
    if has_phrase(text[run.start : run.end], INEXACT):
        result.questions.append(Question(field=spec.key, kind="not_exact", quote=quote))
        return
    start = min(anchor, quantity.start)
    end = max(quantity.end, _mention_end(text, anchor, spec))
    result.candidates.append(
        Candidate(
            field=spec.key,
            value=value,
            unit=spec.unit,
            quote=text[start:end],
            start=start,
            end=end,
            hedged=has_phrase(text[run.start : run.end], HEDGES),
            unit_assumed=quantity.unit is None and dimension_of(spec.unit) is not None,
            corrected_from=corrected,
        )
    )


def _mention_end(text: str, anchor: int, spec: FieldSpec) -> int:
    return next((e for s, e in phrase_spans(text, spec.synonyms) if s == anchor), 0)


def _in_field_unit(q: Quantity, spec: FieldSpec) -> float | None:
    if spec.unit is None:
        return q.value if q.unit is None else None
    return convert(q.value, q.unit, spec.unit)


def _is_negated(text: str, q: Quantity, run: _Run) -> bool:
    following = [t for t in tokenize(text[q.end : run.end]) if t.kind == "word"][:2]
    return has_phrase(" ".join(t.text for t in following), NEGATIONS)


def _read_list(
    text: str, run: _Run, pack: Pack, expected: list[str], found: list[Quantity], result: Extraction
) -> bool:
    """Reads "12 by 3 by 0.2" into an ordered group of fields."""
    joined = all(
        _is_separator(text[a.end : b.start]) for a, b in zip(found, found[1:], strict=False)
    )
    for step in pack.steps:
        for group in step.ordered_groups:
            asked = bool(set(group) & set(expected))
            if len(group) != len(found) or not (joined or asked):
                continue
            shared = found[-1].unit if all(q.unit is None for q in found[:-1]) else None
            for key, q in zip(group, found, strict=True):
                with_unit = Quantity(q.value, q.unit or shared, q.start, q.end)
                before = len(result.candidates)
                _settle(text, run, pack.field(key), [with_unit], q.start, result)
                for c in result.candidates[before:]:
                    c.quote, c.start, c.end = (
                        text[found[0].start : found[-1].end],
                        found[0].start,
                        found[-1].end,
                    )
            return True
    return False


def _is_separator(gap: str) -> bool:
    tokens = tokenize(gap)
    return len(tokens) == 1 and tokens[0].text in SEPARATORS


def _read_expected(
    text: str, run: _Run, pack: Pack, expected: list[str], found: list[Quantity], result: Extraction
) -> None:
    """A bare number answers the question just asked, if only one field can take it."""
    asked = [f for f in pack.fields if f.key in expected and f.type == "number"]
    taken = {c.field for c in result.candidates}
    fits = [
        f
        for f in asked
        if f.key not in taken and any(_in_field_unit(q, f) is not None for q in found)
    ]
    if len(fits) == 1:
        _settle(text, run, fits[0], found, found[0].start, result)
    elif len(asked) == 1 and asked[0].key in taken:
        # A second measurement of the same thing: keep both, so a disagreement becomes a question
        measured = [q for q in found if q.unit and _in_field_unit(q, asked[0]) is not None]
        if measured:
            _settle(text, run, asked[0], measured, measured[0].start, result)
    elif len(asked) == 1 and not fits:
        quote = text[found[0].start : found[-1].end]
        result.questions.append(Question(field=asked[0].key, kind="unit_mismatch", quote=quote))


def _with_leading_no(text: str, mention: _Mention, mentions: list[_Mention]) -> int:
    """In "no sign of any leakage" the "no" comes first and belongs to the leak."""
    breaks = [t.end for t in tokenize(text) if t.kind == "sym" and t.text in BREAKS]
    clause = max([0, *(b for b in breaks if b <= mention.start)])
    earlier = any(clause <= m.start < mention.start for m in mentions)
    before = text[clause : mention.start]
    negated = has_phrase(before, NEGATIONS)
    if not earlier:
        return clause if negated else mention.start
    words = [t for t in tokenize(before) if t.kind != "sym"]
    touching = bool(words) and has_phrase(words[-1].text, NEGATIONS)
    return clause + words[-1].start if touching else mention.start


def _segment_for(text: str, mention: _Mention, mentions: list[_Mention]) -> tuple[int, int]:
    """The words that describe a mention: up to the next mention or the end of the clause."""
    breaks = [t.start for t in tokenize(text) if t.kind == "sym" and t.text in BREAKS]
    later = [m.start for m in mentions if m.start >= mention.end]
    end = min([len(text), *later, *(b for b in breaks if b >= mention.end)])
    if later and end in later or text[mention.end : end].strip():
        return _with_leading_no(text, mention, mentions), end
    return max([0, *(b + 1 for b in breaks if b < mention.start)]), end


def _clause_naming_option(text: str, f: FieldSpec) -> tuple[int, int]:
    """Keeps a "nahi" about something else out of "window AC hai, filter saaf nahi hua"."""
    words = [w for o in f.options for w in (o.value, *o.synonyms)]
    breaks = [t.end for t in tokenize(text) if t.kind == "sym" and t.text in BREAKS]
    edges = [0, *breaks, len(text)]
    clauses = [
        (a, b) for a, b in zip(edges, edges[1:], strict=False) if has_phrase(text[a:b], words)
    ]
    return clauses[0] if len(clauses) == 1 else (0, len(text))


def _read_choices(
    text: str, pack: Pack, expected: list[str], mentions: list[_Mention], result: Extraction
) -> None:
    asked_bools = [f.key for f in pack.fields if f.type == "bool" and f.key in expected]
    for f in pack.fields:
        if f.type not in ("enum", "bool"):
            continue
        mention = next((m for m in mentions if m.field == f.key), None)
        alone = f.type == "enum" and f.key in expected or asked_bools == [f.key]
        if mention:
            start, end = _segment_for(text, mention, mentions)
            if f.type == "bool" and _split_negation(text, mention, start, end):
                quote = text[start:end].strip()
                result.questions.append(
                    Question(field=f.key, kind="ambiguous", options=[True, False], quote=quote)
                )
                continue
        elif alone and not (f.type == "bool" and mentions):
            start, end = _clause_naming_option(text, f)
        else:
            continue
        _read_choice(text, f, start, end, result)


def _split_negation(text: str, mention: _Mention, start: int, end: int) -> bool:
    """A "nahi" between two things may belong to either: "filter saaf nahi leak hai"."""
    between = text[start : mention.start]
    after = text[mention.end : end]
    words = [t.text for t in tokenize(between) if t.kind != "sym"]
    if len(words) > 1 and has_phrase(words[-1], NEGATIONS):
        return False  # "paani kahin se nahi tapak raha" speaks only about the leak
    return (
        has_phrase(between, NEGATIONS)
        and has_phrase(after, AFFIRMATIONS)
        and not has_phrase(between, ["no", "without"])
    )


def _far_negation(part: str) -> bool:
    """ "filter dho diya, paani kahin se nahi ..." : the "nahi" may belong to something else."""
    spans = phrase_spans(part, NEGATIONS)
    words_before = (
        len([t for t in tokenize(part[: spans[0][0]]) if t.kind == "word"]) if spans else 0
    )
    return words_before > NEAR_WORDS


def _read_choice(text: str, f: FieldSpec, start: int, end: int, result: Extraction) -> None:
    part = text[start:end]
    negated = has_phrase(part, NEGATIONS)
    values: list[Value]
    if f.type == "bool":
        values = [False] if negated else [True] if has_phrase(part, AFFIRMATIONS) else []
    else:
        values = [o.value for o in f.options if has_phrase(part, [o.value, *o.synonyms])]
    unclear = f.type == "bool" and _far_negation(part)
    if unclear or len(values) > 1 or (negated and f.type == "enum" and values):
        result.questions.append(
            Question(
                field=f.key,
                kind="ambiguous",
                options=[True, False] if f.type == "bool" else [o.value for o in f.options],
                quote=part.strip(),
            )
        )
    elif values:
        lead = len(part) - len(part.lstrip())
        quote = part.strip()
        result.candidates.append(
            Candidate(
                field=f.key,
                value=values[0],
                quote=quote,
                start=start + lead,
                end=start + lead + len(quote),
                hedged=has_phrase(part, HEDGES),
            )
        )


def _read_dates(
    text: str,
    pack: Pack,
    expected: list[str],
    mentions: list[_Mention],
    result: Extraction,
    today: date,
) -> None:
    for f in pack.fields:
        if f.type != "date" or not (f.key in expected or any(m.field == f.key for m in mentions)):
            continue
        for value, start, end in _dates_in(text, today):
            if value is None:
                quote = text[start:end]
                result.questions.append(Question(field=f.key, kind="say_full_date", quote=quote))
            else:
                result.candidates.append(
                    Candidate(
                        field=f.key,
                        value=value.isoformat(),
                        quote=text[start:end],
                        start=start,
                        end=end,
                    )
                )
            break


def _dates_in(text: str, today: date) -> list[tuple[date | None, int, int]]:
    found: list[tuple[date | None, int, int]] = []
    for m in _DATE.finditer(shadow(text)):
        g = m.groups()
        year, month, day = (g[0], g[1], g[2]) if g[0] else (g[5], g[4], g[3])
        try:
            found.append((date(int(year), int(month), int(day)), *m.span()))
        except ValueError:
            found.append((None, *m.span()))
    for words, value in ((TODAY, today), (YESTERDAY, today - timedelta(days=1)), (KAL, None)):
        found.extend((value, s, e) for s, e in phrase_spans(text, words))
    return found


def _read_free_text(text: str, pack: Pack, expected: list[str], result: Extraction) -> None:
    """If a text field was asked for and nothing else was heard, the reply is the answer."""
    asked = [f for f in pack.fields if f.key in expected and f.type == "text"]
    if len(asked) != 1 or result.candidates or result.questions or yes_or_no(text):
        return
    if words := _content_words(text):
        result.candidates.append(
            Candidate(
                field=asked[0].key,
                value=text[words[0].start : words[-1].end],
                quote=text[words[0].start : words[-1].end],
                start=words[0].start,
                end=words[-1].end,
                hedged=has_phrase(text, HEDGES),
            )
        )


def _content_words(text: str) -> list[Token]:
    return [t for t in tokenize(text) if t.kind != "sym"]
