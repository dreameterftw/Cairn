# Cairn

Voice-and-photo copilot for checklist field work. It loads a task pack, links every fact to evidence, checks it with plain code, and hands anything outside the worker's authority to an expert. "Mark the path. Prove every step."

## Layout
- `apps/api/cairn`: FastAPI + SQLite engine
- `apps/web`: React + Vite PWA (public site, worker app, reviewer console, Pack Studio)
- `packs/`: task packs (YAML). All task knowledge lives here
- `eval/`: synthetic fixtures and the evaluation runner
- `tools/verify_proof.py`: offline checker for exported proof files. Shares no code with the API
- `design/screenshots/`: committed screenshots. Retake with `node e2e/shots.mjs` from `apps/web`
- `docs/`: architecture, authority, data, cost, competitors, demo script
- `DECISIONS.md`: why things are the way they are. Update it when a choice changes

## Commands
API (from `apps/api`, venv in `.venv`):
- `python -m pip install -e ".[dev]"`
- `uvicorn cairn.server:app --reload`
- `pytest -n 4 -q`, `ruff check . ../../eval ../../tools`, `python -m mypy cairn`

Web (from `apps/web`):
- `npm install`, `npm run dev` (proxies `/api` to port 8000)
- `npm run lint`, `npm test`, `npm run build`, `npm run e2e` (needs a build first)
- `node e2e/lighthouse.mjs`: page scores into `docs/lighthouse` (needs a build and an API)

## Rules
1. No task logic in the engine. Fields, rules, wording and expert roles come from packs.
2. Never invent a value. Unknown stays unknown. A value whose quote is not in the transcript is rejected.
3. A language model may suggest values or add escalations. It never sets trust, passes a rule or removes an escalation.
4. Record statuses are only: complete, incomplete, inconsistent, needs expert review. Never output safe, unsafe, approved or compliant as a verdict.
5. Mock speech recognition answers known fixtures only. It never returns text for a real recording.
6. Audit events are append-only. Never update or delete them.
7. Publish only numbers that were measured. Otherwise say "not run".
8. No secrets in git. Settings go in `.env.example`.
9. Small typed functions, no dead code. All example data is synthetic and labelled.
10. Interface text is written as `t("English", "हिंदी")`. Worker screens need both languages.
