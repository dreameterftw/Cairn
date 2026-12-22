import io
import sys
import types
import wave

import numpy as np
import pytest

from cairn.asr import AsrUnavailable, FasterWhisperAsr
from cairn.audio import read_wav, resample
from cairn.pack import Pack
from cairn.quantities import parse_quantities
from cairn.service import spoken_words


def tone(rate: int, seconds: float = 0.5) -> bytes:
    t = np.arange(int(rate * seconds)) / rate
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes((np.sin(2 * np.pi * 200 * t) * 16000).astype("<i2").tobytes())
    return out.getvalue()


@pytest.mark.parametrize("rate", [8000, 16000, 44100])
def test_resampling_keeps_pitch_and_level(rate: int):
    decoded = read_wav(tone(rate))
    assert decoded
    changed = resample(*decoded, 16000)
    assert len(changed) == 8000
    assert np.argmax(np.abs(np.fft.rfft(changed))) == 100  # 200 Hz over half a second
    assert np.abs(changed).max() == pytest.approx(np.abs(decoded[0]).max(), rel=0.05)


def test_hints_never_suggest_a_number(pour: Pack, ac: Pack):
    for pack in (pour, ac):
        words = spoken_words(pack)
        assert words and not any(parse_quantities(w) for w in words)


def test_whisper_gets_samples_and_only_matching_hints(monkeypatch: pytest.MonkeyPatch):
    seen: dict = {}
    ratio = 1.0
    parts: list[str] = []

    class Model:
        def __init__(self, *_: object, **__: object):
            pass

        def transcribe(self, samples: np.ndarray, **options: object):
            seen.update(options, samples=samples)
            part = types.SimpleNamespace(
                start=0,
                end=1,
                text=" 12 meter",
                avg_logprob=-0.2,
                no_speech_prob=0.1,
                compression_ratio=ratio,
            )
            return [part], types.SimpleNamespace(language="en")

    monkeypatch.setitem(sys.modules, "faster_whisper", types.SimpleNamespace(WhisperModel=Model))
    heard = FasterWhisperAsr("small").transcribe(tone(8000), "en", ["length", "लंबाई"], parts.append)
    assert heard.text == "12 meter" and 0.7 < (heard.confidence or 0) < 0.75
    assert seen["samples"].dtype == np.float32 and len(seen["samples"]) == 8000
    assert seen["hotwords"] == "length"
    assert seen["temperature"] == 0
    assert parts == ["12 meter"]
    ratio = 9.0  # text that repeats itself is not trusted, so the worker is asked again
    assert FasterWhisperAsr("small").transcribe(tone(8000), "en").confidence == 0
    with pytest.raises(AsrUnavailable):
        FasterWhisperAsr("small").transcribe(b"not audio", "en")


def test_hindi_can_use_its_own_model(monkeypatch: pytest.MonkeyPatch):
    used: list = []

    class Model:
        def __init__(self, name: str, **_: object):
            self.name = name

        def transcribe(self, _: np.ndarray, **options: object):
            used.append((self.name, options["hotwords"]))
            return [], types.SimpleNamespace(language="hi")

    monkeypatch.setitem(sys.modules, "faster_whisper", types.SimpleNamespace(WhisperModel=Model))
    asr = FasterWhisperAsr("general", "hindi")
    for lang in ("en", "hi", "hinglish"):
        asr.transcribe(tone(16000), lang, ["length"])
    assert used == [("general", "length"), ("hindi", None), ("hindi", None)]
