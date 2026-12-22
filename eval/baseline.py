"""Naive baseline: keyword plus the next digits. No number words, checks or refusals.

This is roughly what a quick regex over a transcript gives. It is not a stand-in for any
commercial product.
"""

import re

from cairn.pack import Pack
from cairn.text import shadow


def read(text: str, pack: Pack) -> dict[str, float]:
    found: dict[str, float] = {}
    lowered = shadow(text)
    for field in pack.fields:
        if field.type != "number":
            continue
        for word in field.synonyms:
            match = re.search(rf"{re.escape(word.lower())}\D{{0,20}}?(\d+(?:\.\d+)?)", lowered)
            if match:
                found[field.key] = float(match.group(1))
                break
    return found
