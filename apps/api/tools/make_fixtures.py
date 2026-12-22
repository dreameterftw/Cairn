"""Generates the synthetic demo clips and photos. Run from apps/api.

The clips are tones and noise, not speech. Their transcripts are written by hand and
used only by the mock recogniser. The photos are drawings.
"""

import io
import json
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = Path(__file__).parents[1] / "cairn" / "fixtures"
RATE = 8000
rng = np.random.default_rng(7)


def clip(seconds: float, noise: float, pitch: float) -> bytes:
    t = np.arange(int(seconds * RATE)) / RATE
    syllables = np.clip(np.sin(2 * np.pi * 1.7 * t), 0, 1) ** 0.5
    voice = 0.3 * syllables * (np.sin(2 * np.pi * pitch * t) + 0.4 * np.sin(4 * np.pi * pitch * t))
    samples = np.clip(voice + rng.normal(0, noise, len(t)), -0.95, 0.95)
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes((samples * 32767).astype("<i2").tobytes())
    return out.getvalue()


CLIPS = {
    "noisy_hinglish.wav": (
        (6, 0.16, 140), "hinglish", 0.52,
        [(0.0, 2.1, "length barah meter hai", 0.58), (2.1, 4.0, "aur width teen meter", 0.51),
         (4.0, 6.0, "depth zero point two meter", 0.47)],
    ),
    "hindi_crew.wav": (
        (3, 0.004, 170), "hi", 0.81, [(0.0, 3.0, "साइट पर पंद्रह मज़दूर हैं", 0.81)],
    ),
    "garbled.wav": ((3, 0.22, 120), "hi", 0.21, [(0.0, 3.0, "लं मीट बा है", 0.21)]),
}  # fmt: skip


def make_clips() -> None:
    folder = OUT / "audio"
    listing = {}
    for name, ((seconds, noise, pitch), language, confidence, parts) in CLIPS.items():
        (folder / name).write_bytes(clip(seconds, noise, pitch))
        segments = [dict(zip(("start", "end", "text", "conf"), p, strict=True)) for p in parts]
        listing[name] = {
            "text": " ".join(p[2] for p in parts),
            "language": language,
            "confidence": confidence,
            "segments": segments,
        }
    text = json.dumps(listing, ensure_ascii=False, indent=2) + "\n"
    (folder / "transcripts.json").write_text(text, encoding="utf-8", newline="\n")


def grain(image: Image.Image, amount: float) -> Image.Image:
    pixels = np.asarray(image).astype(float)
    pixels += rng.normal(0, amount, pixels.shape[:2])[..., None]
    return Image.fromarray(np.clip(pixels, 0, 255).astype("uint8"))


def label(draw: ImageDraw.ImageDraw) -> None:
    draw.rectangle((0, 856, 1200, 900), fill=(30, 28, 26))
    draw.text((20, 862), "SYNTHETIC DEMO DRAWING, NOT A SITE PHOTO", fill=(240, 236, 230),
              font=ImageFont.load_default(26))  # fmt: skip


def formwork() -> Image.Image:
    image = Image.new("RGB", (1200, 900), (150, 160, 168))
    draw = ImageDraw.Draw(image)
    for i in range(7):
        top = 180 + i * 88
        shade = 150 + int(rng.integers(-18, 18))
        draw.rectangle((90, top, 1110, top + 82), fill=(shade + 30, shade - 8, shade - 60),
                       outline=(70, 48, 28), width=4)  # fmt: skip
        for x in (150, 600, 1050):
            draw.ellipse((x, top + 34, x + 14, top + 48), fill=(50, 50, 52))
    for x in (300, 850):
        draw.polygon([(x, 150), (x + 50, 150), (x + 50, 840), (x, 840)], fill=(110, 78, 46))
    label(draw)
    return grain(image, 9)


def rebar() -> Image.Image:
    image = Image.new("RGB", (1200, 900), (118, 112, 104))
    draw = ImageDraw.Draw(image)
    for x in range(60, 1200, 130):
        draw.line((x, 0, x + 40, 860), fill=(122, 66, 38), width=20)
        draw.line((x + 6, 0, x + 46, 860), fill=(176, 104, 66), width=4)
    for y in range(80, 860, 140):
        draw.line((0, y, 1200, y + 24), fill=(104, 56, 32), width=20)
    draw.rectangle((100, 700, 1100, 760), fill=(236, 200, 60), outline=(40, 36, 20), width=3)
    for i in range(51):
        x = 110 + i * 19.4
        draw.line((x, 700, x, 742 if i % 5 == 0 else 722), fill=(20, 20, 20), width=3)
    label(draw)
    return grain(image, 9)


def slump() -> Image.Image:
    image = Image.new("RGB", (1200, 900), (188, 186, 180))
    draw = ImageDraw.Draw(image)
    draw.polygon([(300, 820), (460, 400), (700, 400), (860, 820)], fill=(128, 126, 122))
    draw.rectangle((930, 120, 1010, 830), fill=(246, 244, 238), outline=(30, 30, 30), width=4)
    for i in range(36):
        y = 140 + i * 19
        draw.line((930, y, 990 if i % 5 == 0 else 960, y), fill=(20, 20, 20), width=3)
    draw.rectangle((130, 130, 560, 300), fill=(255, 255, 255), outline=(20, 20, 20), width=5)
    draw.text((170, 158), "120 mm", fill=(10, 10, 10), font=ImageFont.load_default(100))
    label(draw)
    return grain(image, 7)


def make_photos() -> None:
    photos = {"formwork.jpg": formwork(), "rebar.jpg": rebar(), "slump.jpg": slump()}
    photos["rebar_blurred.jpg"] = photos["rebar.jpg"].filter(ImageFilter.GaussianBlur(14))
    for name, image in photos.items():
        image.save(OUT / "photos" / name, "JPEG", quality=86)


if __name__ == "__main__":
    make_clips()
    make_photos()
