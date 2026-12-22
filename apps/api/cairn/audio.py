"""Audio quality estimate for 16-bit PCM WAV. Reports "unknown" for anything else."""

import io
import wave

import numpy as np

from cairn.models import AudioQuality

FRAME_SECONDS = 0.03
MIN_SECONDS = 0.4
MIN_SNR_DB = 8.0
MAX_CLIPPED = 0.01
MIN_LEVEL = 0.004


def read_wav(data: bytes) -> tuple[np.ndarray, int] | None:
    try:
        with wave.open(io.BytesIO(data)) as w:
            if w.getsampwidth() != 2:
                return None
            samples = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
            mono = samples.reshape(-1, w.getnchannels()).mean(axis=1) / 32768.0
            return mono, w.getframerate()
    except (wave.Error, EOFError, ValueError):
        return None


def resample(samples: np.ndarray, rate: int, target: int) -> np.ndarray:
    """Changes the sample rate in the frequency domain. Fine for clips of a minute or so."""
    size = round(len(samples) * target / rate)
    if rate == target or not size:
        return samples.astype(np.float32)
    spectrum = np.fft.rfft(samples)
    kept = np.zeros(size // 2 + 1, dtype=complex)
    shared = min(len(kept), len(spectrum))
    kept[:shared] = spectrum[:shared]
    return (np.fft.irfft(kept, size) * size / len(samples)).astype(np.float32)


def assess_audio(data: bytes) -> AudioQuality:
    decoded = read_wav(data)
    if decoded is None:
        return AudioQuality(verdict="unknown")
    samples, rate = decoded
    seconds = round(len(samples) / rate, 2)
    size = max(1, int(rate * FRAME_SECONDS))
    if seconds < MIN_SECONDS:
        return AudioQuality(verdict="short", seconds=seconds)
    frames = samples[: len(samples) // size * size].reshape(-1, size)
    levels = np.sqrt((frames**2).mean(axis=1)) + 1e-6
    noise, speech = np.percentile(levels, 10), np.percentile(levels, 90)
    snr = round(float(20 * np.log10(speech / noise)), 1)
    clipped = round(float((np.abs(samples) >= 0.99).mean()), 4)
    result = AudioQuality(verdict="good", snr_db=snr, clipped_ratio=clipped, seconds=seconds)
    if clipped > MAX_CLIPPED:
        result.verdict = "clipped"
    elif speech < MIN_LEVEL:
        result.verdict = "quiet"
    elif snr < MIN_SNR_DB:
        result.verdict = "noisy"
    return result
