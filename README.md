# Cairn

**Mark the path. Prove every step.**

Field reports often reach the office late, with missing values and misheard numbers. Cairn walks a worker through a checklist by voice and photo, in Hindi, English or Hinglish. It asks for whatever is missing while the worker is still on site, and links every fact to the words or photo behind it. Questions the worker's record should not settle go to a named expert role.

Built for EY Techathon 7.0, Problem Statement 2. It is a prototype, and all example data is synthetic.

## Try it

You need Python 3.11+ and Node 22+. Run these in two terminals:

```bash
cd apps/api && python -m venv .venv
.venv/Scripts/python -m pip install -e ".[dev]"     # macOS, Linux: .venv/bin/python
.venv/Scripts/python -m uvicorn cairn.server:app
```
```bash
cd apps/web && npm install && npm run dev
```

Open http://localhost:5173. The **Stress lab** replays five hard conditions through the real engine.

With Docker, run `docker compose up --build` and open http://localhost:8080.

## What it does

- **Understands everyday speech.** "Lambai dhai meter, nahi, teen meter" records 3 m and keeps the corrected 2.5 m in the history.
- **Checks on the spot.** It reads numbers back, rejects blurred photos, and points out reused photos and values that disagree.
- **Knows its limits.** It answers no questions. Safety, engineering, medical, legal and money questions go to a person.
- **Flags danger.** A button on every job screen offers a 112 call first, then sends an urgent report to the reviewer. Hazards mentioned in speech are flagged too, when Cairn recognises the wording.
- **Works offline.** Actions wait on the phone and are sent once the connection returns.
- **Shows its proof.** Reviewers see each value beside its source. Every change is in a hash-chained audit trail, and a record can be exported and [checked offline](tools/verify_proof.py).
- **Shows what goes wrong.** Insights lists the items most often missing or corrected, and exports records to a spreadsheet. It never names or ranks workers.
- **Adapts without code.** Each task is a YAML pack. Pack Studio drafts one from a pasted checklist and rehearses it.

## Measured results

| On 100 unseen synthetic sentences | Result |
|---|---|
| Values recorded correctly | 90 of 106 (85%) |
| Wrong or invented values | 2 |
| Contradictions found | 6 of 6 |
| Expert questions caught | 16 of 18 (89%) |
| Harmless remarks also sent to an expert | 5 of 16 |

Of the 16 values it missed, 15 were left blank for the worker to fill in. One was recorded wrongly, and a vague length that should have stayed blank was filled in.

No real workers were recorded, and Hindi speech has **not been measured yet**. English speech from computer voices gave 24 of 24 values, or 22 of 24 with loud steady noise. See [every failure](eval/RESULTS.md) and [how we tested](eval/README.md).

## What is not finished

- **Hindi speech is unproven.** Whisper runs locally and works on English test voices. Hindi still needs testing with real speakers. The Sarvam adapter has not been tested, and IndicConformer is a stub.
- **Speech recognition is off by default.** Without it, only the bundled demo clips are understood. See [how to turn it on](docs/DEPLOYMENT.md#real-speech-recognition).
- **The optional language model** has been tested only with simulated replies.
- **Some hazards told as plain statements are missed.** In our test, a worker's electric shock ("mujhe jhatka laga") was not flagged. The Danger button does not depend on wording.
- **There are no user accounts.** Reviewers share one passcode, and anyone holding a record's link can open and edit that record.

## Documents

[Design brief](docs/DESIGN_BRIEF.md) · [Architecture](docs/ARCHITECTURE.md) · [Authority](docs/AUTHORITY.md) · [Data](docs/DATA_MINIMISATION.md) · [Cost](docs/COST.md) · [Competitors](docs/COMPETITORS.md) · [Deployment](docs/DEPLOYMENT.md) · [Demo script](docs/DEMO_SCRIPT.md) · [Decisions](DECISIONS.md)
