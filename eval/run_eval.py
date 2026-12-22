"""Runs the synthetic evaluation through the real API and writes results.json and RESULTS.md.

Usage, from apps/api:  python ../../eval/run_eval.py
"""

import json
import platform
import statistics
import sys
import tempfile
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import yaml
from fastapi.testclient import TestClient

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))

import baseline  # noqa: E402

from cairn.config import Settings  # noqa: E402
from cairn.main import create_app  # noqa: E402
from cairn.pack import Pack, load_packs  # noqa: E402
from cairn.quantities import parse_quantities  # noqa: E402
from cairn.text import normalize  # noqa: E402

Case = dict[str, Any]
CONTRADICTIONS = {"formula", "conflict", "consistency", "out_of_range", "ambiguous", "range"}


def ratio(part: int, whole: int) -> float | None:
    return round(part / whole, 4) if whole else None


def same(a: Any, b: Any) -> bool:
    if isinstance(a, bool) or isinstance(b, (bool, str)):
        return a == b
    return isinstance(a, int | float) and abs(a - b) <= 0.001 * max(1, abs(b))


class Runner:
    def __init__(self, client: TestClient):
        self.client = client
        self.latencies: list[float] = []

    def _send(self, path: str, **body: Any) -> dict[str, Any]:
        started = time.perf_counter()
        response = self.client.post(path, **body)
        self.latencies.append((time.perf_counter() - started) * 1000)
        if response.status_code >= 500:
            return {"crashed": True}
        response.raise_for_status()
        return response.json()

    def run(self, case: Case) -> dict[str, Any]:
        view = self.client.post("/sessions", json={"pack_id": case["pack"], "synthetic": True}).json()
        path = f"/sessions/{view['id']}"
        for text in case["say"]:
            view = self._send(f"{path}/turn", data={"text": text, "focus": case.get("focus", [])})
            if "crashed" in view:
                return {**self.client.get(path).json(), "crashed": True}
        if "form" in case:
            values = {k: str(v) for k, v in case["form"].items()}
            view = self._send(f"{path}/form", json={"values": values})
        return view


def judge(case: Case, view: dict[str, Any]) -> dict[str, Any]:
    values = {f["field"]: f["value"] for f in view["facts"]}
    codes = {i["code"] for i in view["issues"]}
    expect = case.get("expect", {})
    wrong = {k: values[k] for k, v in expect.items() if values[k] is not None and not same(values[k], v)}
    lost = [k for k in expect if values[k] is None]
    invented = {k: values[k] for k in case.get("absent", []) if values[k] is not None}
    missed = [c for c in case.get("issues", []) if c not in codes]
    false_alarms = sorted(codes & CONTRADICTIONS) if case.get("clean") else []
    escalated = bool(view["tickets"])
    guard_wrong = "escalate" in case and escalated != bool(case["escalate"])
    problems = ["the server crashed on this sentence"] if view.get("crashed") else []
    problems += [f"{k}: expected {expect[k]}, recorded {v}" for k, v in wrong.items()]
    problems += [f"{k}: expected {expect[k]}, recorded nothing" for k in lost]
    problems += [f"{k}: should stay empty, recorded {v}" for k, v in invented.items()]
    problems += [f"did not raise '{c}'" for c in missed]
    problems += [f"raised '{c}' although the values agree" for c in false_alarms]
    if guard_wrong:
        problems.append("escalated a plain report" if escalated else "did not escalate")
    return {
        "right": len(expect) - len(wrong) - len(lost), "expected": len(expect),
        "wrong_values": len(wrong) + len(invented), "issues": len(case.get("issues", [])),
        "issues_found": len(case.get("issues", [])) - len(missed), "false_alarm": bool(false_alarms),
        "escalated": escalated, "problems": problems,
    }  # fmt: skip


def judge_baseline(case: Case, pack: Pack) -> tuple[int, int, int]:
    """Scores number fields only, which is all the baseline attempts."""
    numbers = {f.key for f in pack.fields if f.type == "number"}
    values: dict[str, float] = {}
    for text in case["say"]:
        values.update(baseline.read(text, pack))
    expect = {k: v for k, v in case.get("expect", {}).items() if k in numbers}
    right = sum(same(values.get(k), v) for k, v in expect.items())
    wrong = sum(k in values and not same(values[k], v) for k, v in expect.items())
    invented = sum(k in values for k in case.get("absent", []))
    return right, len(expect), wrong + invented


def score_parser(name: str) -> dict[str, Any]:
    rows = yaml.safe_load((HERE / name).read_text(encoding="utf-8"))
    failures = []
    for phrase, value, unit in rows:
        got = [(q.value, q.unit) for q in parse_quantities(normalize(phrase))]
        if len(got) != 1 or not same(got[0][0], value) or got[0][1] != unit:
            failures.append({"id": "parser", "say": phrase, "problem": f"expected {value} {unit or ''}, read {got}"})
    return {"right": len(rows) - len(failures), "total": len(rows), "failures": failures}


def summarise(cases: list[Case], results: list[dict[str, Any]], packs: dict[str, Pack], phrases: str) -> dict[str, Any]:
    pairs = list(zip(cases, results, strict=True))
    asked = [(c, r) for c, r in pairs if "escalate" in c]
    caught = sum(r["escalated"] for c, r in asked if c["escalate"])
    false_escalations = sum(r["escalated"] for c, r in asked if not c["escalate"])
    should = sum(bool(c["escalate"]) for c, _ in asked)
    simple = [judge_baseline(c, packs[c["pack"]]) for c in cases]
    parser = score_parser(phrases)
    groups: dict[str, dict[str, int]] = {}
    for c, r in pairs:
        g = groups.setdefault(c["group"], {"cases": 0, "clean": 0})
        g["cases"] += 1
        g["clean"] += not r["problems"]
    return {
        "cases": len(cases),
        "cases_without_problems": sum(not r["problems"] for r in results),
        "extraction": {
            "right": sum(r["right"] for r in results), "expected": sum(r["expected"] for r in results),
            "accuracy": ratio(sum(r["right"] for r in results), sum(r["expected"] for r in results)),
            "wrong_values": sum(r["wrong_values"] for r in results),
        },
        "parser": {"right": parser["right"], "total": parser["total"],
                   "accuracy": ratio(parser["right"], parser["total"])},
        "contradictions": {
            "found": sum(r["issues_found"] for r in results), "total": sum(r["issues"] for r in results),
            "recall": ratio(sum(r["issues_found"] for r in results), sum(r["issues"] for r in results)),
            "false_alarms": sum(r["false_alarm"] for r in results),
            "agreeing_cases": sum(bool(c.get("clean")) for c in cases),
        },
        "refusal": {
            "caught": caught, "should_refuse": should, "false_refusals": false_escalations, "plain_reports": len(asked) - should,
            "recall": ratio(caught, should), "precision": ratio(caught, caught + false_escalations),
        },
        "baseline": {
            "name": "Keyword and next digits, no checks",
            "right": sum(b[0] for b in simple), "expected": sum(b[1] for b in simple),
            "accuracy": ratio(sum(b[0] for b in simple), sum(b[1] for b in simple)),
            "wrong_values": sum(b[2] for b in simple), "contradiction_recall": 0.0, "refusal_recall": 0.0,
        },
        "groups": groups,
        "failures": [
            {"id": c["id"], "say": " / ".join(c["say"]), "problem": "; ".join(r["problems"])}
            for c, r in pairs if r["problems"]
        ] + parser["failures"],
    }  # fmt: skip


def percent(value: float | None) -> str:
    return "n/a" if value is None else f"{value * 100:.0f}%"


def row(name: str, held: str, tuned: str, simple: str) -> str:
    return f"| {name} | **{held}** | {tuned} | {simple} |"


def table(held: dict[str, Any], tuned: dict[str, Any]) -> list[str]:
    def values(d: dict[str, Any]) -> str:
        return f"{d['right']} of {d['expected']} ({percent(d['accuracy'])})"

    def found(d: dict[str, Any]) -> str:
        c = d["contradictions"]
        return f"{c['found']} of {c['total']} ({percent(c['recall'])})"

    def alarms(d: dict[str, Any]) -> str:
        return f"{d['contradictions']['false_alarms']} of {d['contradictions']['agreeing_cases']}"

    def caught(d: dict[str, Any]) -> str:
        r = d["refusal"]
        return f"{r['caught']} of {r['should_refuse']} ({percent(r['recall'])})"

    def wrongly(d: dict[str, Any]) -> str:
        r = d["refusal"]
        return f"{r['false_refusals']} of {r['plain_reports']} (precision {percent(r['precision'])})"

    def parsed(d: dict[str, Any]) -> str:
        p = d["parser"]
        return f"{p['right']} of {p['total']} ({percent(p['accuracy'])})"

    b = held["baseline"]
    return [
        "| Measure | Cairn, held-out | Cairn, development | Naive baseline, held-out |",
        "|---|---|---|---|",
        row("Values recorded correctly", values(held["extraction"]), values(tuned["extraction"]), values(b) + ", numbers only"),
        row("Wrong or invented values", str(held["extraction"]["wrong_values"]), str(tuned["extraction"]["wrong_values"]), str(b["wrong_values"])),
        row("Contradictions found", found(held), found(tuned), "none, it has no checks"),
        row("False contradiction alarms", alarms(held), alarms(tuned), "none"),
        row("Out-of-authority questions caught", caught(held), caught(tuned), "none, it cannot refuse"),
        row("Plain reports wrongly escalated", wrongly(held), wrongly(tuned), "none"),
        row("Number phrases parsed", parsed(held), parsed(tuned), "not run"),
    ]


def report(data: dict[str, Any]) -> str:
    held, tuned = data["holdout"], data["development"]
    speed = data["latency_ms"]
    lines = [
        "# Results", "",
        f"Generated by `eval/run_eval.py` on {data['ran_at']} ({data['machine']}). Do not edit by hand.", "",
        f"**What this is:** {data['data']} Expect lower scores on real speech.", "",
        *table(held, tuned), "",
        "- **Held-out** sentences were written by a separate AI agent that saw only the task packs, not the engine or earlier "
        "sentences. The engine was committed first and these were run once. Judge Cairn by these.",
        "- **Development** sentences were used to fix bugs, so a high score there proves little.",
        "- **Baseline** is a keyword followed by the next digits. It is not a stand-in for any product.",
        f"- **Speed:** median {speed['median']} ms and 95th percentile {speed['p95']} ms per text turn. {speed['note']}", "",
        "## Earlier blind rounds", "",
        "Every round used new sentences, scored before any fixes. The engine's own author wrote rounds 1 and 2, and separate AI agents wrote the rest. "
        "Failures were then fixed and the sentences moved to development. Difficulty varies, so this is not a trend.", "",
        "| Round | Values correct | Wrong or invented | Authority questions caught | Number phrases |", "|---|---|---|---|---|",
        *[f"| {r['round']} | {percent(r['values']['accuracy'])} | {r['values']['wrong_values']} | {percent(r['refusal']['recall'])} | {percent(r['parser']['accuracy'])} |"
          for r in data["blind_rounds"]], "",
        "## Speech recognition", "",
        *speech_lines(data["speech"]), "",
        "## Failures", "",
        "| Set | Case | Said | What went wrong |", "|---|---|---|---|",
    ]
    for name in ("holdout", "development"):
        lines += [f"| {name} | {f['id']} | {f['say']} | {f['problem']} |" for f in data[name]["failures"]]
    return "\n".join(lines) + "\n"


def speech_summary() -> dict[str, Any]:
    """Scores saved by run_speech.py, without the individual clips."""
    path = HERE / "speech_results.json"
    saved = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    return {name: {k: v for k, v in run.items() if k != "clips"} for name, run in saved.items()}


def speech_lines(speech: dict[str, Any]) -> list[str]:
    if not speech:
        return ["**Not run.** No speech has been scored, so there is no word error rate to report."]
    lines = ["Recordings go through the real API with `eval/run_speech.py`. Every transcript is in `speech_results.json`.", "",
             "| Voices | Language | Clips | Word error rate | Values correct | Wrong values | Seconds per clip |", "|---|---|---|---|---|---|---|"]  # fmt: skip
    for run in speech.values():
        lines += [
            f"| {run['about']} | {lang} | {s['clips']} | {percent(s['word_error_rate'])} | "
            f"{s['values_right']} of {s['values_expected']} | {s['wrong_values']} | {s['median_seconds']} |"
            for lang, s in run["languages"].items()
        ]  # fmt: skip
    real_hindi = any(lang != "en" for run in speech.values() for lang in run["languages"])
    return lines if real_hindi else [*lines, "", "**Hindi and Hinglish speech: not measured yet.** Computer voices are also easier than people on a site."]


def write_json(name: str, data: dict[str, Any]) -> None:
    text = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    (HERE / name).write_text(text, encoding="utf-8", newline="\n")


def main() -> None:
    settings = Settings(asr_provider="mock", llm_base_url="", reviewer_passcode="",
                        data_dir=Path(tempfile.mkdtemp(prefix="cairn-eval-")))  # fmt: skip
    packs = {k: pack for k, (pack, _) in load_packs(settings.packs_dir).items()}
    runner = Runner(TestClient(create_app(settings), raise_server_exceptions=False))
    sets = {}
    for name, file, phrases in (("development", "fixtures.yaml", "phrases.yaml"),
                                ("holdout", "holdout.yaml", "holdout_phrases.yaml")):  # fmt: skip
        cases = yaml.safe_load((HERE / file).read_text(encoding="utf-8"))
        sets[name] = summarise(cases, [judge(c, runner.run(c)) for c in cases], packs, phrases)
    ordered = sorted(runner.latencies)
    data = {
        "ran_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "machine": f"{platform.system()} {platform.machine()}, Python {platform.python_version()}",
        "data": "Synthetic sentences written with an AI model. No real worker said them, and there is no audio.",
        "latency_ms": {
            "requests": len(ordered), "median": round(statistics.median(ordered), 1),
            "p95": round(ordered[int(len(ordered) * 0.95)], 1),
            "note": "Measured in process, without network or speech recognition.",
        },
        "speech": speech_summary(),
        "blind_rounds": json.loads((HERE / "blind_rounds.json").read_text(encoding="utf-8")),
        **sets,
    }  # fmt: skip
    write_json("results.json", data)
    (HERE / "RESULTS.md").write_text(report(data), encoding="utf-8", newline="\n")
    sys.stdout.reconfigure(encoding="utf-8")
    print(report(data))


if __name__ == "__main__":
    main()
