"""Speech recognition adapters behind one interface."""

import hashlib
import io
import json
import math
from functools import cached_property
from pathlib import Path
from typing import Any, Protocol

import httpx
from pydantic import BaseModel

from cairn.config import Settings
from cairn.models import Segment

FIXTURES = Path(__file__).parent / "fixtures" / "audio"


class Transcript(BaseModel):
    text: str
    language: str | None = None
    confidence: float | None = None
    segments: list[Segment] = []
    synthetic: bool = False


class AsrUnavailable(Exception):
    """Raised with a message that is fit to show to a worker."""


class AsrProvider(Protocol):
    name: str

    def transcribe(self, audio: bytes, lang_hint: str | None) -> Transcript: ...


class MockAsr:
    """Knows the bundled synthetic clips only. It never invents text for a real recording."""

    name = "mock"

    @cached_property
    def _known(self) -> dict[str, Transcript]:
        listing = json.loads((FIXTURES / "transcripts.json").read_text(encoding="utf-8"))
        return {
            hashlib.sha256((FIXTURES / name).read_bytes()).hexdigest(): Transcript(
                **entry, synthetic=True
            )
            for name, entry in listing.items()
        }

    def transcribe(self, audio: bytes, lang_hint: str | None) -> Transcript:
        known = self._known.get(hashlib.sha256(audio).hexdigest())
        if known is None:
            raise AsrUnavailable("Speech recognition is not set up on this server. Please type.")
        return known


class FasterWhisperAsr:
    """Local Whisper through faster-whisper. The model downloads on first use."""

    name = "faster_whisper"

    def __init__(self, model: str):
        self._size = model

    @cached_property
    def _model(self) -> Any:
        try:
            from faster_whisper import WhisperModel
        except ImportError as err:
            raise AsrUnavailable("faster-whisper is not installed. Please type.") from err
        return WhisperModel(self._size, device="cpu", compute_type="int8")

    def transcribe(self, audio: bytes, lang_hint: str | None) -> Transcript:
        # Hinglish is transcribed as Hindi, which keeps English words in Devanagari.
        language = {"en": "en", "hi": "hi", "hinglish": "hi"}.get(lang_hint or "")
        parts, info = self._model.transcribe(
            io.BytesIO(audio),
            language=language,
            vad_filter=True,
            beam_size=5,
            condition_on_previous_text=False,
        )
        segments = [
            Segment(
                start=round(p.start, 2),
                end=round(p.end, 2),
                text=p.text.strip(),
                conf=round(min(1.0, math.exp(p.avg_logprob)) * (1 - p.no_speech_prob), 3),
            )
            for p in parts
        ]
        seconds = sum(s.end - s.start for s in segments)
        weighted = sum(s.conf * (s.end - s.start) for s in segments)
        return Transcript(
            text=" ".join(s.text for s in segments),
            language=info.language,
            confidence=round(weighted / seconds, 3) if seconds else 0.0,
            segments=segments,
        )


class SarvamAsr:
    """Hosted Sarvam speech-to-text. Audio leaves the server when this is enabled."""

    name = "sarvam"
    url = "https://api.sarvam.ai/speech-to-text"

    def __init__(self, api_key: str):
        self._key = api_key

    def transcribe(self, audio: bytes, lang_hint: str | None) -> Transcript:
        if not self._key:
            raise AsrUnavailable("SARVAM_API_KEY is not set. Please type.")
        language = "en-IN" if lang_hint == "en" else "hi-IN"
        try:
            response = httpx.post(
                self.url,
                headers={"api-subscription-key": self._key},
                timeout=30,
                files={"file": ("speech.wav", audio, "audio/wav")},
                data={"language_code": language},
            )
            response.raise_for_status()
        except httpx.HTTPError as err:
            raise AsrUnavailable("The speech service did not respond. Please type.") from err
        body = response.json()
        # The service gives no confidence, so it stays unknown instead of being assumed.
        return Transcript(text=body.get("transcript", ""), language=body.get("language_code"))


class IndicConformerAsr:
    """Recommended open Indic model (AI4Bharat, MIT licence). Not wired up yet.

    To implement: load `ai4bharat/indic-conformer-600m-multilingual` with transformers,
    resample to 16 kHz mono, call the model with a language code, and return segments.
    """

    name = "indic_conformer"

    def transcribe(self, audio: bytes, lang_hint: str | None) -> Transcript:
        raise AsrUnavailable("IndicConformer is not wired up yet. Please type.")


def build_asr(settings: Settings) -> AsrProvider:
    providers: dict[str, AsrProvider] = {
        "mock": MockAsr(),
        "faster_whisper": FasterWhisperAsr(settings.whisper_model),
        "sarvam": SarvamAsr(settings.sarvam_api_key),
        "indic_conformer": IndicConformerAsr(),
    }
    if settings.asr_provider not in providers:
        raise ValueError(f"ASR_PROVIDER must be one of: {', '.join(providers)}")
    return providers[settings.asr_provider]
