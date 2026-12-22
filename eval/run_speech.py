"""Scores speech recognition through the real API: recording in, recorded values out.

Usage, from apps/api:
  python ../../eval/run_speech.py FOLDER [--noise DB] [--save NAME --about "who spoke, and how"]

FOLDER holds WAV files named after sentence ids, such as m01-anything.wav.
Needs `pip install -e ".[asr]"` and a downloaded Whisper model.
"""

import argparse
import io
import json
import statistics
import sys
import tempfile
import time
import wave
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import numpy as np
import yaml
from fastapi.testclient import TestClient

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))

from run_eval import judge, write_json  # noqa: E402

from cairn.audio import read_wav  # noqa: E402
from cairn.config import Settings  # noqa: E402
from cairn.main import create_app  # noqa: E402
from cairn.quantities import parse_quantities  # noqa: E402
from cairn.text import normalize, tokenize  # noqa: E402


def words(text: str) -> list[str]:
    """Comparable words. "twelve" and "12" count as the same, and so do spelling variants."""
    text, found, at = normalize(text), [], 0
    for q in [*parse_quantities(text), None]:
        end = q.start if q else len(text)
        found += [t.key for t in tokenize(text[at:end]) if t.kind != "sym"]
        if q:
            found.append(f"{q.value:g}{q.unit or ''}")
            at = q.end
    return found


def errors(reference: list[str], heard: list[str]) -> int:
    """Word edit distance."""
    row = list(range(len(heard) + 1))
    for i, r in enumerate(reference, 1):
        previous, row[0] = row[0], i
        for j, h in enumerate(heard, 1):
            previous, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, previous + (r != h))
    return row[-1]


def with_noise(data: bytes, snr_db: float) -> bytes:
    """Adds steady noise at a chosen level below the voice."""
    decoded = read_wav(data)
    if decoded is None:
        return data
    samples, rate = decoded
    power = np.mean(samples**2) / 10 ** (snr_db / 10)
    noisy = samples + np.random.default_rng(7).normal(0, power**0.5, len(samples))
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes((np.clip(noisy, -0.98, 0.98) * 32767).astype("<i2").tobytes())
    return out.getvalue()


def score(rows: list[dict[str, Any]]) -> dict[str, Any]:
    asked = [r for r in rows if r["should_escalate"]]
    return {
        "clips": len(rows),
        "words": sum(r["words"] for r in rows),
        "word_errors": sum(r["word_errors"] for r in rows),
        "word_error_rate": round(sum(r["word_errors"] for r in rows) / sum(r["words"] for r in rows), 4),
        "values_right": sum(r["right"] for r in rows),
        "values_expected": sum(r["expected"] for r in rows),
        "wrong_values": sum(r["wrong_values"] for r in rows),
        "questions_caught": sum(r["escalated"] for r in asked),
        "questions": len(asked),
        "median_seconds": round(statistics.median(r["seconds"] for r in rows), 2),
    }


def run(folder: Path, noise: float | None) -> list[dict[str, Any]]:
    listing = yaml.safe_load((HERE / "speech" / "sentences.yaml").read_text(encoding="utf-8"))
    cases = {c["id"]: c for c in listing}
    settings = Settings(asr_provider="faster_whisper", llm_base_url="", reviewer_passcode="",
                        data_dir=Path(tempfile.mkdtemp(prefix="cairn-speech-")))  # fmt: skip
    client = TestClient(create_app(settings))
    rows = []
    for path in sorted(folder.glob("*.wav")):
        case = cases.get(path.stem.split("-")[0])
        if case is None:
            continue
        audio = with_noise(path.read_bytes(), noise) if noise is not None else path.read_bytes()
        view = client.post("/sessions", json={"pack_id": case["pack"], "lang": case["lang"]}).json()
        started = time.perf_counter()
        response = client.post(
            f"/sessions/{view['id']}/turn",
            data={"focus": case.get("focus", [])},
            files={"audio": ("speech.wav", audio, "audio/wav")},
        )
        seconds = time.perf_counter() - started
        response.raise_for_status()
        view = response.json()
        heard = view["turns"][-1]["text"] if view["turns"] else ""
        reference = words(case["text"])
        result = judge(case, view)
        rows.append({
            "clip": path.stem, "lang": case["lang"], "said": case["text"], "heard": heard, "seconds": seconds,
            "words": len(reference), "word_errors": errors(reference, words(heard)),
            "should_escalate": bool(case.get("escalate")), **result,
        })  # fmt: skip
    return rows


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--noise", type=float, help="add noise this many dB below the voice")
    parser.add_argument("--save", help="store under this name in speech_results.json")
    parser.add_argument("--about", default="", help="who spoke and how, shown with the results")
    parser.add_argument("--scores-only", action="store_true", help="do not store what was heard, for people's voices")
    args = parser.parse_args()
    rows = run(args.folder, args.noise)
    if not rows:
        sys.exit("No WAV files with a known sentence id in that folder")
    result = {
        "about": args.about, "noise_db": args.noise, "ran_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "model": f"faster-whisper {Settings().whisper_model}{f', {hindi} for Hindi' if (hindi := Settings().whisper_model_hi) else ''}, CPU, int8",
        "languages": {lang: score([r for r in rows if r["lang"] == lang]) for lang in sorted({r["lang"] for r in rows})},
        "clips": [] if args.scores_only else [{k: r[k] for k in ("clip", "said", "heard", "problems")} for r in rows],
    }  # fmt: skip
    print(json.dumps(result["languages"], indent=1))
    for r in rows:
        print(f"{r['clip']}: {r['heard']}" + (f"   !! {'; '.join(r['problems'])}" if r["problems"] else ""))
    if args.save:
        path = HERE / "speech_results.json"
        saved = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        write_json(path.name, {**saved, args.save: result})


if __name__ == "__main__":
    main()
