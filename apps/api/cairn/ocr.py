"""Optional OCR through RapidOCR. Results always need the worker's confirmation."""

import io
from functools import lru_cache
from importlib.util import find_spec
from typing import Any

import numpy as np
from PIL import Image, ImageOps

from cairn.models import OcrLine

MIN_CONFIDENCE = 0.5


@lru_cache
def _engine() -> Any | None:
    try:
        from rapidocr_onnxruntime import RapidOCR
    except ImportError:
        return None
    return RapidOCR()


def available() -> bool:
    return find_spec("rapidocr_onnxruntime") is not None


def read_text(data: bytes) -> list[OcrLine] | None:
    """Text lines in a photo, or None when OCR is not installed."""
    engine = _engine()
    if engine is None:
        return None
    image = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    lines, _ = engine(np.asarray(image))
    return [_line(box, text, float(conf), image.size) for box, text, conf in lines or []]


def _line(box: list[list[float]], text: str, conf: float, size: tuple[int, int]) -> OcrLine:
    xs, ys = [p[0] / size[0] for p in box], [p[1] / size[1] for p in box]
    region = [min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)]
    return OcrLine(text=text, conf=round(conf, 3), region=[round(v, 4) for v in region])
