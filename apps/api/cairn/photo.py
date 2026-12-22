"""Photo checks: sharpness, exposure, size, capture details, faces and reuse."""

import hashlib
import io
import math
from datetime import datetime
from functools import lru_cache

import cv2
import imagehash
import numpy as np
from PIL import ExifTags, Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel

MIN_SIDE = 480
WORK_SIDE = 1024
DARK, BRIGHT = 35.0, 225.0
SAME_PHOTO_BITS = 6
FAR_KM = 1.0
Image.MAX_IMAGE_PIXELS = 60_000_000


class NotAPhoto(Exception):
    pass


class PhotoCheck(BaseModel):
    sha256: str
    phash: str
    width: int
    height: int
    sharpness: float
    brightness: float
    faces: int
    taken_at: str | None
    gps: tuple[float, float] | None
    problems: list[str]


def _open(data: bytes) -> Image.Image:
    try:
        image = Image.open(io.BytesIO(data))
        image.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as err:
        raise NotAPhoto("This file is not a photo we can read.") from err
    return image


def _work_copy(image: Image.Image) -> np.ndarray:
    upright = ImageOps.exif_transpose(image).convert("L")
    upright.thumbnail((WORK_SIDE, WORK_SIDE))
    return np.asarray(upright)


@lru_cache
def _face_finder() -> cv2.CascadeClassifier:
    return cv2.CascadeClassifier(
        cv2.data.haarcascades + "haarcascade_frontalface_default.xml"  # type: ignore[attr-defined]
    )


def _faces(gray: np.ndarray) -> list[tuple[int, int, int, int]]:
    found = _face_finder().detectMultiScale(gray, scaleFactor=1.1, minNeighbors=7, minSize=(48, 48))
    return [(int(x), int(y), int(w), int(h)) for x, y, w, h in found]


def _taken_at(exif: Image.Exif) -> str | None:
    raw = exif.get_ifd(ExifTags.IFD.Exif).get(ExifTags.Base.DateTimeOriginal)
    try:
        return datetime.strptime(str(raw), "%Y:%m:%d %H:%M:%S").isoformat()
    except ValueError:
        return None


def _gps(exif: Image.Exif) -> tuple[float, float] | None:
    info = exif.get_ifd(ExifTags.IFD.GPSInfo)
    try:
        lat, lon = (sum(float(part) / 60**i for i, part in enumerate(info[key])) for key in (2, 4))
    except (KeyError, TypeError, ValueError, ZeroDivisionError):
        return None
    return (
        round(-lat if info.get(1) == "S" else lat, 5),
        round(-lon if info.get(3) == "W" else lon, 5),
    )


def check_photo(data: bytes, blur_threshold: float) -> PhotoCheck:
    image = _open(data)
    gray = _work_copy(image)
    exif = image.getexif()
    sharpness = round(float(cv2.Laplacian(gray, cv2.CV_64F).var()), 1)
    brightness = round(float(gray.mean()), 1)
    faces = len(_faces(gray))
    problems = [
        name
        for name, hit in {
            "too_small": min(image.size) < MIN_SIDE,
            "too_dark": brightness < DARK,
            "too_bright": brightness > BRIGHT,
            "blurred": sharpness < blur_threshold,
            "face_visible": faces > 0,
        }.items()
        if hit
    ]
    return PhotoCheck(
        sha256=hashlib.sha256(data).hexdigest(),
        phash=str(imagehash.phash(image)),
        width=image.width,
        height=image.height,
        sharpness=sharpness,
        brightness=brightness,
        faces=faces,
        taken_at=_taken_at(exif),
        gps=_gps(exif),
        problems=problems,
    )


def looks_same(a: str, b: str) -> bool:
    return bool(imagehash.hex_to_hash(a) - imagehash.hex_to_hash(b) <= SAME_PHOTO_BITS)


def distance_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1, lat2, lon2 = map(math.radians, (*a, *b))
    h = (
        math.sin((lat2 - lat1) / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    )
    return 12742 * math.asin(math.sqrt(h))


def hours_before(taken_at: str, moment: datetime) -> float:
    """Photo time has no zone, so both are compared as local wall-clock time."""
    return (moment - datetime.fromisoformat(taken_at)).total_seconds() / 3600


def blur_faces(data: bytes) -> bytes:
    """Returns a JPEG with every detected face blurred, keeping date and location."""
    source = _open(data)
    exif = source.getexif()
    exif.pop(ExifTags.Base.Orientation, None)
    image = np.asarray(ImageOps.exif_transpose(source).convert("RGB")).copy()
    gray = _work_copy(source)
    scale = image.shape[1] / gray.shape[1]
    for x, y, w, h in _faces(gray):
        left, top = int(x * scale), int(y * scale)
        right, bottom = int((x + w) * scale), int((y + h) * scale)
        region = image[top:bottom, left:right]
        size = max(31, (right - left) // 2 | 1)
        image[top:bottom, left:right] = cv2.GaussianBlur(region, (size, size), 0)
    out = io.BytesIO()
    Image.fromarray(image).save(out, "JPEG", quality=92, exif=exif)
    return out.getvalue()
