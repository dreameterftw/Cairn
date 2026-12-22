"""Text normalisation and tokenising that keeps character offsets intact."""

import re
import unicodedata
from dataclasses import dataclass

_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
_TOKEN = re.compile(
    r"""
    (?P<unit3>(?<![a-z])m(?:3|\^3|³)(?![a-z0-9]))
  | (?P<code>(?<![\d.])[a-z]+-?\d+[a-z0-9]*)
  | (?P<num>\d+(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)
  | (?P<word>[a-z]+|[\u0900-\u0963\u0970-\u097f]+)
  | (?P<sym>[x×*/%°,;.।?!\n-])
    """,
    re.VERBOSE,
)


@dataclass(frozen=True)
class Token:
    text: str
    key: str
    kind: str
    start: int
    end: int


def normalize(text: str) -> str:
    """Canonical transcript form. Stored transcripts always go through this first."""
    return re.sub(r"[ \t\r]+", " ", unicodedata.normalize("NFC", text)).strip()


def shadow(text: str) -> str:
    """Lowercase copy with ASCII digits. Same length as the input, so offsets line up."""
    lowered = "".join(c.lower() if len(c.lower()) == 1 else c for c in text)
    return lowered.translate(_DIGITS)


# Speech recognisers spell loan words many ways: फ़िल्टर / फिलटर, प्रेशर / प्रैशर, सप्लाई / सप्लाय
_DEVANAGARI = str.maketrans(
    {"\u093c": None, "\u094d": None, "ँ": "ं", "ी": "ि", "ू": "ु", "ै": "े", "ई": "इ", "य": "इ"}
)


def word_key(word: str) -> str:
    """Folds spelling variants: Devanagari vowel length and joins, roman vowel length."""
    if word and "\u0900" <= word[0] <= "\u097f":
        return word.translate(_DEVANAGARI)
    if len(word) < 3:
        return word  # "mm" must never fold into "m"
    folded = word.replace("aa", "a").replace("ee", "i").replace("oo", "u")
    folded = re.sub(r"(.)\1+", r"\1", folded).replace("chh", "ch").replace("w", "v")
    return re.sub(r"(?<=[aeiou])h$", "", folded)


def tokenize(text: str) -> list[Token]:
    found = []
    for m in _TOKEN.finditer(shadow(text)):
        kind = m.lastgroup or "word"
        raw = m.group()
        found.append(Token(raw, word_key(raw) if kind == "word" else raw, kind, m.start(), m.end()))
    return found


def phrase_spans(text: str, phrases: list[str]) -> list[tuple[int, int]]:
    """Finds whole-word phrase matches, tolerant of spelling variants. Longest match wins."""
    tokens = tokenize(text)
    keys = [t.key for t in tokens]
    wanted = sorted({tuple(t.key for t in tokenize(normalize(p))) for p in phrases}, key=len)
    spans: list[tuple[int, int]] = []
    i = 0
    while i < len(tokens):
        size = max((len(p) for p in wanted if p and tuple(keys[i : i + len(p)]) == p), default=0)
        if size:
            spans.append((tokens[i].start, tokens[i + size - 1].end))
        i += size or 1
    return spans


def has_phrase(text: str, phrases: list[str]) -> bool:
    return bool(phrase_spans(text, phrases))
