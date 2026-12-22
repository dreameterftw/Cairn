"""Speech recognition adapters behind one interface."""

import hashlib
import json
import logging
import math
from collections.abc import Callable
from functools import cached_property
from importlib.util import find_spec
from pathlib import Path
from threading import Lock, Thread
from typing import Any, Protocol

import httpx
from pydantic import BaseModel

from cairn.audio import read_wav, resample
from cairn.config import Settings
from cairn.models import Segment

log = logging.getLogger(__name__)
WHISPER_RATE = 16_000
FIXTURES = Path(__file__).parent / "fixtures" / "audio"


class Transcript(BaseModel):
    text: str
    language: str | None = None
    confidence: float | None = None
    segments: list[Segment] = []
    synthetic: bool = False


# Text that compresses this well repeats itself. Whisper uses the same limit.
REPEATS_ITSELF = 2.4

OnPart = Callable[[str], None]


class AsrUnavailable(Exception):
    """Raised with a message that is fit to show to a worker."""


class AsrProvider(Protocol):
    """`words` are task terms that may help recognition. They never contain numbers."""

    name: str

    def transcribe(
        self,
        audio: bytes,
        lang_hint: str | None,
        words: list[str] | None = None,
        on_part: OnPart | None = None,
    ) -> Transcript: ...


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

    def transcribe(
        self,
        audio: bytes,
        lang_hint: str | None,
        words: list[str] | None = None,
        on_part: OnPart | None = None,
    ) -> Transcript:
        known = self._known.get(hashlib.sha256(audio).hexdigest())
        if known is None:
            raise AsrUnavailable("Speech recognition is not set up on this server. Please type.")
        if on_part:
            for segment in known.segments:
                on_part(segment.text)
        return known


class FasterWhisperAsr:
    """Local Whisper. Models download when the server first starts.

    `hindi_model` is an optional second model for Hindi and Hinglish speech.
    """

    name = "faster_whisper"

    def __init__(self, model: str, hindi_model: str = ""):
        self._general, self._hindi = model, hindi_model or model
        self._models: dict[str, Any] = {}
        self._loading = Lock()

    def _model(self, name: str) -> Any:
        with self._loading:
            if name not in self._models:
                try:
                    from faster_whisper import WhisperModel
                except ImportError as err:
                    raise AsrUnavailable("faster-whisper is not installed. Please type.") from err
                self._models[name] = WhisperModel(name, device="cpu", compute_type="int8")
            return self._models[name]

    def warm_up(self) -> None:
        """Loads the models early, so the first worker does not wait for them."""
        try:
            for name in (self._general, self._hindi):
                self._model(name)
        except Exception:  # any failure is reported when somebody speaks
            log.exception("The speech model could not be loaded")

    def transcribe(
        self,
        audio: bytes,
        lang_hint: str | None,
        words: list[str] | None = None,
        on_part: OnPart | None = None,
    ) -> Transcript:
        decoded = read_wav(audio)
        if decoded is None:
            raise AsrUnavailable("This recording could not be read. Please type.")
        # Hinglish is transcribed as Hindi, which keeps English words in Devanagari.
        language = {"en": "en", "hi": "hi", "hinglish": "hi"}.get(lang_hint or "")
        # Hints help English. In Hindi the model repeated them instead of listening.
        hints = [w for w in words or [] if w.isascii()] if language == "en" else []
        parts, info = self._model(self._general if language == "en" else self._hindi).transcribe(
            resample(*decoded, WHISPER_RATE),
            language=language,
            hotwords=", ".join(hints) or None,
            vad_filter=True,
            beam_size=5,
            temperature=0,  # no random retries, which made up words and took minutes
            condition_on_previous_text=False,
        )
        segments: list[Segment] = []
        rambling = False
        for p in parts:
            conf = round(min(1.0, math.exp(p.avg_logprob)) * (1 - p.no_speech_prob), 3)
            text = p.text.strip()
            segments.append(
                Segment(start=round(p.start, 2), end=round(p.end, 2), text=text, conf=conf)
            )
            rambling = rambling or p.compression_ratio > REPEATS_ITSELF
            if on_part:
                on_part(text)
        seconds = sum(s.end - s.start for s in segments)
        weighted = sum(s.conf * (s.end - s.start) for s in segments)
        return Transcript(
            text=" ".join(s.text for s in segments),
            language=info.language,
            confidence=round(weighted / seconds, 3) if seconds and not rambling else 0.0,
            segments=segments,
        )


class SarvamAsr:
    """Hosted Sarvam speech-to-text. Audio leaves the server when this is enabled."""

    name = "sarvam"
    url = "https://api.sarvam.ai/speech-to-text"

    def __init__(self, api_key: str):
        self._key = api_key

    def transcribe(
        self,
        audio: bytes,
        lang_hint: str | None,
        words: list[str] | None = None,
        on_part: OnPart | None = None,
    ) -> Transcript:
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

    def transcribe(
        self,
        audio: bytes,
        lang_hint: str | None,
        words: list[str] | None = None,
        on_part: OnPart | None = None,
    ) -> Transcript:
        raise AsrUnavailable("IndicConformer is not wired up yet. Please type.")


def is_ready(provider: AsrProvider, settings: Settings) -> bool:
    """True when real speech can be written down, so the app never offers a dead microphone."""
    if provider.name == "faster_whisper":
        return find_spec("faster_whisper") is not None
    return provider.name == "sarvam" and bool(settings.sarvam_api_key)


def warm_up(provider: AsrProvider) -> None:
    if isinstance(provider, FasterWhisperAsr):
        Thread(target=provider.warm_up, daemon=True).start()


def build_asr(settings: Settings) -> AsrProvider:
    providers: dict[str, AsrProvider] = {
        "mock": MockAsr(),
        "faster_whisper": FasterWhisperAsr(settings.whisper_model, settings.whisper_model_hi),
        "sarvam": SarvamAsr(settings.sarvam_api_key),
        "indic_conformer": IndicConformerAsr(),
    }
    if settings.asr_provider not in providers:
        raise ValueError(f"ASR_PROVIDER must be one of: {', '.join(providers)}")
    return providers[settings.asr_provider]
