"""HTTP API. Interactive documentation is served at /docs."""

import json
import secrets
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import unquote

import yaml
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool as run
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, Response, StreamingResponse
from pydantic import BaseModel, Field

from cairn import asr, ocr
from cairn.asr import AsrUnavailable
from cairn.audit import Event
from cairn.config import Settings
from cairn.draft import DraftError, draft_pack
from cairn.insights import Insights, build_csv, build_insights
from cairn.models import Value
from cairn.pack import PackReport, check_pack
from cairn.photo import NotAPhoto
from cairn.proof import build_proof
from cairn.rehearse import Rehearsal, rehearse
from cairn.review import Decision, EscalationItem, QueueItem, Reviews
from cairn.seed import seed_demo
from cairn.service import AuditReport, CairnService, NotAllowed, PackSummary, SessionView
from cairn.store import SessionMissing
from cairn.stream import as_events

FIXTURES = Path(__file__).parent / "fixtures"
MAX_UPLOAD = 15 * 1024 * 1024
MAX_TEXT = 2000
Text = Annotated[str, Field(min_length=1, max_length=MAX_TEXT)]


class Health(BaseModel):
    ok: bool = True
    asr: str
    asr_ready: bool
    llm: bool
    ocr: bool
    review_locked: bool


class PackSource(BaseModel):
    source: str = Field(max_length=200_000)


class DraftRequest(BaseModel):
    checklist: str = Field(min_length=1, max_length=20_000)
    title: str = Field(min_length=1, max_length=80)


class RehearseRequest(PackSource):
    lines: list[Annotated[str, Field(max_length=MAX_TEXT)]] = Field(max_length=50)


class StartRequest(BaseModel):
    pack_id: str
    lang: Literal["en", "hi", "hinglish"] = "en"
    keep_audio: bool = False
    synthetic: bool = False


class ConfirmRequest(BaseModel):
    fields: list[str]
    action: Literal["yes", "no", "choose"]
    value: Value | None = None
    request_id: str | None = None


class AskRequest(BaseModel):
    question: Text
    request_id: str | None = None
    urgent: bool = False


class SkipRequest(BaseModel):
    field: str
    reason: Annotated[str, Field(min_length=1, max_length=200)]


class FormRequest(BaseModel):
    values: dict[str, Annotated[str, Field(max_length=200)]]
    request_id: str | None = None


class SubmitRequest(BaseModel):
    acknowledge_gaps: bool = False


class AuditLog(BaseModel):
    events: list[Event]
    report: AuditReport


async def _read(upload: UploadFile) -> bytes:
    data = await upload.read(MAX_UPLOAD + 1)
    if len(data) > MAX_UPLOAD:
        raise HTTPException(413, "This file is larger than 15 MB")
    return data


def create_app(settings: Settings | None = None) -> FastAPI:
    config = settings or Settings()
    service = CairnService(config)
    asr.warm_up(service.asr)
    reviews = Reviews(service)
    if config.seed_demo:
        seed_demo(service, reviews)
    app = FastAPI(
        title="Cairn API", version="0.1.0", description="Mark the path. Prove every step."
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(config.cors_origins),
        allow_methods=["*"],
        allow_headers=["*"],
    )
    _add_error_handlers(app)
    _add_public_routes(app, service, config)
    _add_worker_routes(app, service)
    _add_review_routes(app, service, reviews, config)
    return app


def _add_error_handlers(app: FastAPI) -> None:
    def answer(status: int, message: str, **extra: object) -> JSONResponse:
        return JSONResponse({"detail": message, **extra}, status_code=status)

    @app.exception_handler(SessionMissing)
    async def missing(_: Request, __: SessionMissing) -> JSONResponse:
        return answer(404, "We could not find that record")

    @app.exception_handler(NotAllowed)
    async def not_allowed(_: Request, err: NotAllowed) -> JSONResponse:
        return answer(409, str(err), issues=[i.model_dump() for i in err.issues])

    @app.exception_handler(DraftError)
    async def no_draft(_: Request, err: DraftError) -> JSONResponse:
        return answer(422, str(err))

    @app.exception_handler(AsrUnavailable)
    async def no_asr(_: Request, err: AsrUnavailable) -> JSONResponse:
        return answer(503, str(err))

    @app.exception_handler(NotAPhoto)
    async def no_photo(_: Request, err: NotAPhoto) -> JSONResponse:
        return answer(422, str(err))


def _add_public_routes(app: FastAPI, service: CairnService, config: Settings) -> None:
    @app.get("/health")
    def health() -> Health:
        return Health(
            asr=service.asr.name,
            asr_ready=asr.is_ready(service.asr, config),
            llm=config.llm_enabled,
            ocr=ocr.available(),
            review_locked=bool(config.reviewer_passcode),
        )

    @app.get("/packs")
    def packs() -> list[PackSummary]:
        return service.packs()

    @app.get("/packs/{pack_id}/source")
    def pack_source(pack_id: str) -> PackSource:
        return PackSource(source=service.pack_source(pack_id))

    @app.post("/packs/validate")
    def validate_pack(body: PackSource) -> PackReport:
        return check_pack(body.source)

    @app.post("/packs/draft")
    def draft(body: DraftRequest) -> PackSource:
        """Builds an editable draft pack from a pasted checklist or CSV."""
        library = [service.pack(p.id) for p in service.packs() if not p.imported]
        return PackSource(source=draft_pack(body.checklist, body.title, library))

    @app.post("/packs/rehearse")
    def try_pack(body: RehearseRequest) -> Rehearsal:
        """Runs sample sentences through a pack without saving anything."""
        report = check_pack(body.source)
        if report.pack is None:
            raise HTTPException(422, "Fix the pack errors first")
        return rehearse(report.pack, body.lines)

    @app.get("/eval/results")
    def eval_results() -> dict:
        path = config.eval_dir / "results.json"
        if not path.exists():
            raise HTTPException(404, "The evaluation has not been run yet")
        return json.loads(path.read_text(encoding="utf-8"))

    @app.get("/demo/scenarios")
    def scenarios() -> list[dict]:
        return yaml.safe_load((FIXTURES / "scenarios.yaml").read_text(encoding="utf-8"))

    @app.get("/demo/files/{folder}/{name}")
    def demo_file(folder: Literal["audio", "photos"], name: str) -> FileResponse:
        known = {p.name: p for p in (FIXTURES / folder).iterdir()}
        if name not in known:
            raise HTTPException(404, "No such demo file")
        return FileResponse(known[name])


def _add_worker_routes(app: FastAPI, service: CairnService) -> None:
    @app.post("/sessions", status_code=201)
    def start(body: StartRequest) -> SessionView:
        return service.start(body.pack_id, body.lang, body.keep_audio, body.synthetic)

    @app.get("/sessions/{session_id}")
    def read(session_id: str) -> SessionView:
        return service.view(session_id)

    @app.post("/sessions/{session_id}/turn")
    async def turn(
        session_id: str,
        text: Annotated[str | None, Form(max_length=MAX_TEXT)] = None,
        audio: Annotated[UploadFile | None, File()] = None,
        focus: Annotated[list[str] | None, Form()] = None,
        replace: Annotated[bool, Form()] = False,
        request_id: Annotated[str | None, Form()] = None,
    ) -> SessionView:
        """Send either typed text or one recording."""
        if audio is not None:
            data = await _read(audio)
            return await run(service.hear, session_id, data, focus or [], replace, request_id)
        if text and text.strip():
            return await run(service.say, session_id, text, focus or [], replace, request_id)
        raise HTTPException(422, "Say or type something first")

    @app.post("/sessions/{session_id}/turn/stream")
    async def turn_stream(
        session_id: str,
        audio: Annotated[UploadFile, File()],
        focus: Annotated[list[str] | None, Form()] = None,
        replace: Annotated[bool, Form()] = False,
        request_id: Annotated[str | None, Form()] = None,
    ) -> StreamingResponse:
        """Like /turn, but sends each part of the transcript as soon as it is recognised."""
        data = await _read(audio)

        def work(on_part: asr.OnPart) -> SessionView:
            return service.hear(session_id, data, focus or [], replace, request_id, on_part)

        headers = {"X-Accel-Buffering": "no", "Cache-Control": "no-store"}
        return StreamingResponse(as_events(work), media_type="text/event-stream", headers=headers)

    @app.post("/sessions/{session_id}/evidence")
    async def evidence(
        session_id: str,
        field: Annotated[str, Form()],
        photo: Annotated[UploadFile, File()],
        request_id: Annotated[str | None, Form()] = None,
    ) -> SessionView:
        return await run(service.add_photo, session_id, field, await _read(photo), request_id)

    @app.post("/sessions/{session_id}/form")
    def form(session_id: str, body: FormRequest) -> SessionView:
        return service.add_form(session_id, body.values, body.request_id)

    @app.post("/sessions/{session_id}/photos/{photo_id}/blur-faces")
    def blur(session_id: str, photo_id: str) -> SessionView:
        return service.blur_faces(session_id, photo_id)

    @app.post("/sessions/{session_id}/confirm")
    def confirm(session_id: str, body: ConfirmRequest) -> SessionView:
        return service.confirm(session_id, body.fields, body.action, body.value, body.request_id)

    @app.post("/sessions/{session_id}/skip")
    def skip(session_id: str, body: SkipRequest) -> SessionView:
        return service.cannot_provide(session_id, body.field, body.reason)

    @app.post("/sessions/{session_id}/ask")
    def ask(session_id: str, body: AskRequest) -> SessionView:
        return service.ask(session_id, body.question, body.request_id, body.urgent)

    @app.post("/sessions/{session_id}/submit")
    def submit(session_id: str, body: SubmitRequest) -> SessionView:
        return service.submit(session_id, body.acknowledge_gaps)

    @app.get("/sessions/{session_id}/dossier")
    def dossier(session_id: str) -> SessionView:
        return service.view(session_id)

    @app.get("/sessions/{session_id}/proof")
    def proof(session_id: str) -> Response:
        """One file with the record, its events and photos. tools/verify_proof.py checks it offline."""
        session, pack_source = service.store.load(session_id)
        content = build_proof(session, pack_source, service.store.events(session_id), service.store)
        headers = {"Content-Disposition": f'attachment; filename="cairn-{session.id}.zip"'}
        return Response(content, media_type="application/zip", headers=headers)

    @app.get("/sessions/{session_id}/photos/{photo_id}")
    def photo_file(session_id: str, photo_id: str) -> FileResponse:
        view = service.view(session_id)
        if not any(p.id == photo_id and p.accepted for p in view.photos):
            raise HTTPException(404, "That photo is not in this record")
        return FileResponse(service.store.photos / photo_id, media_type="image/jpeg")

    @app.get("/sessions/{session_id}/audio/{turn_id}")
    def audio_file(session_id: str, turn_id: str) -> FileResponse:
        view = service.view(session_id)
        if not any(t.id == turn_id and t.audio_kept for t in view.turns):
            raise HTTPException(404, "The audio was deleted after it was written down")
        return FileResponse(service.store.audio / turn_id, media_type="audio/wav")

    @app.get("/audit/{session_id}")
    def audit(session_id: str) -> AuditLog:
        report = service.audit(session_id)
        return AuditLog(events=service.store.events(session_id), report=report)

    @app.get("/audit/{session_id}/verify")
    def verify(session_id: str, alter: int | None = None) -> AuditReport:
        return service.audit(session_id, alter)


def _add_review_routes(
    app: FastAPI, service: CairnService, reviews: Reviews, config: Settings
) -> None:
    def reviewer(x_reviewer_code: Annotated[str, Header()] = "") -> None:
        expected = config.reviewer_passcode
        given = unquote(x_reviewer_code)
        if expected and not secrets.compare_digest(given.encode(), expected.encode()):
            raise HTTPException(401, "Enter the reviewer passcode")

    locked = [Depends(reviewer)]

    @app.get("/review/queue", dependencies=locked)
    def queue() -> list[QueueItem]:
        return reviews.queue()

    @app.get("/review/escalations", dependencies=locked)
    def escalations() -> list[EscalationItem]:
        return reviews.escalations()

    @app.get("/review/insights", dependencies=locked)
    def insights(include_demo: bool = True) -> Insights:
        return build_insights(service.store, include_demo)

    @app.get("/review/export/{pack_id}.csv", dependencies=locked)
    def export(pack_id: str, include_demo: bool = True) -> Response:
        content = build_csv(service.store, pack_id, include_demo)
        return Response(content, media_type="text/csv; charset=utf-8")

    @app.post("/review/{session_id}/decision", dependencies=locked)
    def decide(session_id: str, body: Decision) -> SessionView:
        return reviews.decide(session_id, body)

    @app.post("/packs/import", dependencies=locked)
    def import_pack(body: PackSource) -> PackReport:
        return service.import_pack(body.source)
