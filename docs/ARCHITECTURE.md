# Architecture

```mermaid
flowchart LR
  W[Worker app<br/>offline queue] -->|speech, text, photo| API[FastAPI engine]
  P[(Task pack<br/>YAML)] --> API
  API --> ASR[Speech recognition<br/>swappable]
  API -.optional.-> LLM[Language model<br/>quotes only]
  API --> DB[(SQLite: records<br/>and audit chain)]
  R[Reviewer console] <--> API
  API --> Z[Proof file] --> V[Offline verifier]
```

## Path of one sentence

```mermaid
sequenceDiagram
  participant W as Worker
  participant G as Authority guard
  participant E as Extractor
  participant C as Checks
  participant A as Audit chain
  W->>G: "length 12 nahi 14 meter, dhalai kar dein?"
  G->>A: question sent to the site engineer
  W->>E: same sentence
  E->>E: value 14 m, quote kept, 12 m noted as corrected
  E->>C: reject if the quote is not in the transcript
  C->>A: value recorded, state fingerprint
  C->>W: "Length 14 metres. Correct?"
```

## Main parts of `apps/api/cairn`

| Module | Job |
|---|---|
| `pack.py` | Loads and validates task packs |
| `quantities.py` | Reads spoken numbers and units |
| `extract.py` | Finds values and their exact quotes |
| `guard.py` | Spots questions and chooses the expert |
| `assess.py` | Works out trust, issues and status on every read |
| `photo.py`, `audio.py` | Check blur, exposure, reuse, faces and noise |
| `audit.py`, `proof.py` | Hash chain and exportable proof file |
| `asr.py`, `stream.py` | Speech recognition, and showing words as they are heard |
| `seed.py` | Labelled example records for demo servers |
| `insights.py` | Counts across records, and spreadsheet export |
| `service.py`, `review.py` | Worker and reviewer actions |

## Rules that hold it together
- **Trust is calculated, never stored.** It comes from evidence, checks and confirmation.
- **A model can only point at words.** Our parser reads the value from the quote.
- **The engine knows no tasks.** Fields, limits and expert roles live in packs. Both sample packs use the same engine.
- **A record and its audit event are saved in one transaction.**

## Limits
SQLite and local files suit one server. For several servers, move to PostgreSQL and object storage. Someone who controls the server could rebuild the whole audit chain, which is why the code is printed on the report.
