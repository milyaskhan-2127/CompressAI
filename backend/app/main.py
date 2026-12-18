import asyncio
import csv
import io
import json
from contextlib import asynccontextmanager
from uuid import UUID
from xml.sax.saxutils import escape

from fastapi import FastAPI, HTTPException, Query, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from PIL import features
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from .config import ROOT, Config
from .contracts import AGENTS, METHOD_LABELS, EvaluationRequest, Method, Objective, SettingsUpdate
from .coverage import REQUIREMENTS, supports_requirement
from .database import evaluations, events, experiences, images, sessions, settings
from .datasets import prepare_data
from .evaluation import Experiment
from .imaging import ImageValidationError
from .provider import ProviderError
from .service import TERMINAL, BusyError, Service

PREFIX = "/api/v1"
ALLOWED_ORIGINS = {"http://127.0.0.1:8000", "http://localhost:8000",
                   "http://127.0.0.1:5173", "http://localhost:5173",
                   "http://127.0.0.1:4173", "http://localhost:4173"}


def public_case(case):
    return {key: value for key, value in case.items() if key != "path"}


def create_app(config=None, provider=None, *, include_data=True):
    config = config or Config()
    service = Service(config, provider)
    experiments = Experiment(service)

    @asynccontextmanager
    async def lifespan(app):
        await service.initialize()
        await experiments.initialize()
        if include_data:
            service.cases, service.examples = await asyncio.to_thread(prepare_data, config.workspace)
        yield
        for evaluation_id in list(experiments.tasks):
            await experiments.cancel(evaluation_id)
        if experiments.tasks:
            await asyncio.gather(*list(experiments.tasks.values()), return_exceptions=True)
        await service.close()

    app = FastAPI(title="CompressAI", version="1.0.0", lifespan=lifespan)
    app.state.service = service
    app.state.experiments = experiments

    @app.middleware("http")
    async def prevent_cross_origin_writes(request, call_next):
        origin = request.headers.get("origin")
        if request.method not in {"GET", "HEAD", "OPTIONS"} and origin and origin not in ALLOWED_ORIGINS:
            return JSONResponse({"detail": "This local server accepts requests from the local application."}, status_code=403)
        if request.url.hostname not in {"localhost", "127.0.0.1", "::1", "testserver"}:
            return JSONResponse({"detail": "Use the application’s loopback address."}, status_code=400)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.exception_handler(ImageValidationError)
    async def invalid_image(_request, error):
        return JSONResponse({"detail": str(error)}, status_code=422)

    @app.exception_handler(ProviderError)
    async def provider_error(_request, error):
        return JSONResponse({"detail": str(error)}, status_code=503)

    @app.exception_handler(BusyError)
    async def conflict(_request, error):
        return JSONResponse({"detail": str(error)}, status_code=409)

    @app.exception_handler(ValueError)
    async def invalid_argument(_request, error):
        return JSONResponse({"detail": str(error)}, status_code=422)

    async def lookup(table, identifier):
        item = await service.store.get(table, str(identifier))
        if item is None:
            raise HTTPException(404, "This record is unavailable.")
        return item

    @app.get(f"{PREFIX}/health")
    async def health():
        return {"status": "ok", "provider": service.provider.source, "webp": features.check("webp"),
                "model": service.provider.model, "limits": {"bytes": config.max_bytes, "pixels": config.max_pixels}}

    @app.get(f"{PREFIX}/catalog")
    async def catalog():
        return {"agents": AGENTS, "methods": METHOD_LABELS}

    @app.post(f"{PREFIX}/sessions", status_code=201)
    async def new_session():
        return {"id": await service.store.session(service.provider.source)}

    @app.get(f"{PREFIX}/sessions")
    async def history(search: str = "", status: str = "", method: str = "", limit: int = Query(100, ge=1, le=200), offset: int = Query(0, ge=0)):
        statement = select(sessions).where(sessions.c.evaluation_id.is_(None)).order_by(sessions.c.created_at.desc())
        if status:
            statement = statement.where(sessions.c.status == status)
        if method:
            statement = statement.where(sessions.c.objective["method"].as_string() == method)
        if search:
            statement = statement.outerjoin(images, (images.c.session_id == sessions.c.id) & (images.c.role == "original"))
            statement = statement.where(sessions.c.id.contains(search, autoescape=True) |
                                        images.c.profile["name"].as_string().contains(search, autoescape=True))
        return [await service.snapshot(session) for session in await service.store.rows(statement.limit(limit).offset(offset))]

    @app.post(f"{PREFIX}/sessions/{{session_id}}/image")
    async def upload_image(session_id: UUID, file: UploadFile):
        try:
            return await service.upload(await lookup(sessions, session_id), file.filename or "", file.read)
        finally:
            await file.close()

    @app.put(f"{PREFIX}/sessions/{{session_id}}/objective")
    async def save_objective(session_id: UUID, objective: Objective):
        return await service.objective(await lookup(sessions, session_id), objective)

    @app.post(f"{PREFIX}/sessions/{{session_id}}/start", status_code=202)
    async def start(session_id: UUID):
        await service.queue(str(session_id))
        return {"status": "QUEUED"}

    @app.post(f"{PREFIX}/sessions/{{session_id}}/cancel", status_code=202)
    async def cancel(session_id: UUID):
        await service.cancel(str(session_id))
        return {"status": "CANCEL_REQUESTED"}

    @app.get(f"{PREFIX}/sessions/{{session_id}}")
    async def snapshot(session_id: UUID):
        return await service.snapshot(await lookup(sessions, session_id))

    @app.get(f"{PREFIX}/sessions/{{session_id}}/events")
    async def timeline(session_id: UUID, after: int = Query(0, ge=0)):
        await lookup(sessions, session_id)
        return await service.store.timeline(str(session_id), after)

    @app.get(f"{PREFIX}/sessions/{{session_id}}/messages")
    async def messages(session_id: UUID):
        await lookup(sessions, session_id)
        return await service.store.session_artifacts(str(session_id), "message")

    @app.get(f"{PREFIX}/sessions/{{session_id}}/state")
    async def state(session_id: UUID):
        await lookup(sessions, session_id)
        return await service.store.session_artifacts(str(session_id), "state")

    @app.get(f"{PREFIX}/sessions/{{session_id}}/attempts")
    async def attempts(session_id: UUID):
        await lookup(sessions, session_id)
        return await service.store.session_artifacts(str(session_id), "attempt")

    @app.get(f"{PREFIX}/sessions/{{session_id}}/reasoning")
    async def reasoning(session_id: UUID):
        await lookup(sessions, session_id)
        return await service.store.session_artifacts(str(session_id), "reasoning", "reflection", "tree", "adaptation")

    @app.get(f"{PREFIX}/sessions/{{session_id}}/results")
    async def results(session_id: UUID):
        return (await lookup(sessions, session_id))["result"]

    @app.get(f"{PREFIX}/sessions/{{session_id}}/report")
    async def session_report(session_id: UUID, format: str = "pdf"):
        session = await service.snapshot(await lookup(sessions, session_id))
        trace = await service.store.rows(select(events).where(events.c.session_id == str(session_id)).order_by(events.c.sequence))
        if format == "json":
            return Response(json.dumps({"session": session, "events": trace}, indent=2), media_type="application/json",
                            headers={"Content-Disposition": f'attachment; filename="compressai-{session_id}.json"'})
        stream = io.BytesIO()
        document = SimpleDocTemplate(stream, title="CompressAI Execution Report")
        styles = getSampleStyleSheet()
        for style in ("Title", "Heading2", "BodyText"):
            styles[style].textColor = colors.HexColor("#203B55")
        content = [Paragraph("CompressAI Execution Report", styles["Title"]),
                   Paragraph(str(session_id), styles["BodyText"]),
                   Paragraph(escape(f"{session['status']} · {session['source']}"), styles["BodyText"]), Spacer(1, 12)]
        result = session.get("result") or {}
        content.append(Paragraph("Outcome", styles["Heading2"]))
        for field in ("reason", "duration_ms", "reasoning_steps", "llm_calls", "tool_calls"):
            if field in result:
                content.append(Paragraph(escape(f"{field.replace('_', ' ').capitalize()}: {result[field]}"), styles["BodyText"]))
        if result.get("candidate"):
            for field in ("bytes", "ssim", "psnr", "reduction_pct", "failed_constraints"):
                content.append(Paragraph(escape(f"{field.upper()}: {result['candidate']['metrics'][field]}"), styles["BodyText"]))
        content.append(Paragraph("Execution timeline", styles["Heading2"]))
        for event in trace:
            content.append(Paragraph(escape(f"{event['sequence']} · {event['type']} · {event['summary']}"), styles["BodyText"]))
        document.build(content)
        return Response(stream.getvalue(), media_type="application/pdf",
                        headers={"Content-Disposition": f'attachment; filename="compressai-{session_id}.pdf"'})

    @app.delete(f"{PREFIX}/sessions/{{session_id}}")
    async def delete_session(session_id: UUID, confirm: bool = False):
        if not confirm:
            raise HTTPException(422, "Confirm session removal.")
        await lookup(sessions, session_id)
        await service.delete(str(session_id))
        return {"removed": True}

    @app.get(f"{PREFIX}/images/{{image_id}}/preview")
    async def preview(image_id: UUID):
        image = await lookup(images, image_id)
        path = service.path(image["path"])
        if not path.is_file():
            raise HTTPException(404, "The image file was removed.")
        return FileResponse(path, headers={"Cache-Control": "private, max-age=3600"})

    @app.get(f"{PREFIX}/images/{{image_id}}/download")
    async def download(image_id: UUID, acknowledge: bool = False):
        image = await lookup(images, image_id)
        if image["role"] == "candidate":
            attempts = await service.store.session_artifacts(image["session_id"], "attempt")
            measured = next((item["metrics"] for item in attempts if item["image_id"] == image["id"]), None)
            if not measured or not measured["safe"]:
                raise HTTPException(409, "This candidate is ineligible for download.")
            if not measured["valid"] and not acknowledge:
                raise HTTPException(409, "Confirm that this candidate misses one or more objectives.")
        path = service.path(image["path"])
        if not path.is_file():
            raise HTTPException(404, "The image file was removed.")
        return FileResponse(path, filename=f"compressai-{image_id}{path.suffix}")

    @app.get(f"{PREFIX}/memory/experiences")
    async def memory_experiences(search: str = ""):
        rows = await service.store.rows(select(experiences).order_by(experiences.c.created_at.desc()).limit(500))
        return [item for item in rows if search.casefold() in json.dumps(item["data"]).casefold()]

    @app.get(f"{PREFIX}/memory/experiences/{{experience_id}}")
    async def memory_detail(experience_id: UUID):
        return await lookup(experiences, experience_id)

    @app.get(f"{PREFIX}/memory/retrievals")
    async def retrievals(session: UUID | None = None):
        statement = select(events).where(events.c.type.in_(("MEMORY_RETRIEVED", "MEMORY_APPLIED"))).order_by(events.c.timestamp.desc())
        if session:
            statement = statement.where(events.c.session_id == str(session))
        return await service.store.rows(statement.limit(300))

    @app.delete(f"{PREFIX}/memory/experiences")
    async def clear_all(confirm: bool = False):
        if not confirm:
            raise HTTPException(422, "Confirm clearing reusable memory.")
        await service.store.clear_experience()
        return {"removed": True}

    @app.delete(f"{PREFIX}/memory/experiences/{{experience_id}}")
    async def remove_experience(experience_id: UUID, confirm: bool = False):
        if not confirm:
            raise HTTPException(422, "Confirm experience removal.")
        await service.store.clear_experience(str(experience_id))
        return {"removed": True}

    @app.get(f"{PREFIX}/evaluation/cases")
    async def cases():
        return [public_case(case) for case in service.cases if case["split"] == "evaluation"]

    @app.get(f"{PREFIX}/datasets/cases")
    async def datasets():
        return [public_case(case) for case in service.cases]

    @app.get(f"{PREFIX}/datasets/{{case_id}}/preview")
    async def dataset_preview(case_id: str):
        case = next((item for item in service.cases if item["id"] == case_id), None)
        if not case:
            raise HTTPException(404, "This dataset case is unavailable.")
        return FileResponse(case["path"])

    @app.post(f"{PREFIX}/datasets/{{case_id}}/session", status_code=201)
    async def dataset_session(case_id: str, method: Method = Method.REFLECTION, memory: bool | None = None):
        case = next((item for item in service.cases if item["id"] == case_id), None)
        if not case:
            raise HTTPException(404, "This dataset case is unavailable.")
        if case["split"] == "evaluation":
            memory = False
        return {"id": await experiments.create_case_session(case, method, episodic=memory)}

    @app.get(f"{PREFIX}/evaluation/runs")
    async def evaluation_history():
        return await service.store.rows(select(evaluations).order_by(evaluations.c.created_at.desc()).limit(50))

    @app.post(f"{PREFIX}/evaluation/runs", status_code=202)
    async def start_evaluation(request: EvaluationRequest):
        return {"id": await experiments.start(request)}

    @app.get(f"{PREFIX}/evaluation/runs/{{evaluation_id}}")
    async def evaluation_detail(evaluation_id: UUID):
        return await experiments.report(await lookup(evaluations, evaluation_id))

    @app.post(f"{PREFIX}/evaluation/runs/{{evaluation_id}}/cancel", status_code=202)
    async def cancel_evaluation(evaluation_id: UUID):
        await experiments.cancel(str(evaluation_id))
        return {"cancel_requested": True}

    @app.post(f"{PREFIX}/evaluation/runs/{{evaluation_id}}/resume", status_code=202)
    async def resume_evaluation(evaluation_id: UUID):
        await experiments.resume(str(evaluation_id))
        return {"resumed": True}

    @app.get(f"{PREFIX}/evaluation/runs/{{evaluation_id}}/export")
    async def export_evaluation(evaluation_id: UUID, format: str = "csv"):
        report = await experiments.report(await lookup(evaluations, evaluation_id))
        if format == "json":
            return Response(json.dumps(report, indent=2), media_type="application/json",
                            headers={"Content-Disposition": 'attachment; filename="compressai-evaluation.json"'})
        buffer = io.StringIO()
        columns = ["label", "runs", "correctness", "consistency", "duration_ms", "reasoning_steps", "llm_calls",
                   "total_tokens", "tool_calls", "attempt_count", "candidate_count", "branch_count", "reflection_count",
                   "adaptation_count", "strategy_agreement", "size_sd", "ssim_sd"]
        writer = csv.DictWriter(buffer, fieldnames=columns, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(report["comparison"])
        return Response(buffer.getvalue(), media_type="text/csv",
                        headers={"Content-Disposition": 'attachment; filename="compressai-comparison.csv"'})

    @app.get(f"{PREFIX}/coverage")
    async def coverage():
        executed = await service.store.rows(select(sessions).where(
            sessions.c.source == "live_nvidia", sessions.c.status.in_(["SUCCEEDED", "UNMET_CONSTRAINTS"]),
        ).order_by(sessions.c.created_at.desc()).limit(200))
        trace_by_id = {session["id"]: await service.store.timeline(session["id"], limit=1000) for session in executed}
        complete = await service.store.rows(select(evaluations).where(evaluations.c.status == "COMPLETED"))
        complete_evidence = None
        for item in complete:
            config_snapshot = item["config"]
            if (config_snapshot.get("source") == "live_nvidia" and len(set(config_snapshot["case_ids"])) >= 5
                    and len(set(config_snapshot["methods"])) == 7):
                report = await experiments.report(item)
                expected_pairs = {
                    (case, method) for case in config_snapshot["case_ids"] for method in config_snapshot["methods"]
                }
                measured_pairs = {
                    (trial["case_id"], trial["method"]) for trial in report["trials"]
                    if trial["result"] and trial["result"]["attempt_count"] > 0
                }
                if report["total"] == report["finished"] and expected_pairs <= measured_pairs:
                    complete_evidence = item["id"]
                    break
        output = []
        for code, label, implementation, route, required, scenario in REQUIREMENTS:
            matches = []
            for session in executed:
                trace = trace_by_id[session["id"]]
                if set(required) <= {event["type"] for event in trace} and supports_requirement(code, trace, session):
                    matches.append(session["id"])
            evidence_id = complete_evidence if code == "13" else next(iter(matches), None)
            if code == "07" and not complete_evidence:
                evidence_id = None
            if code == "11":
                applied = [(session_id, event["payload"]) for session_id, trace in trace_by_id.items()
                           for event in trace if event["type"] == "MEMORY_APPLIED"]
                evidence_id = next((session_id for session_id, payload in applied if payload.get("experience_id")), None)
                if not any(payload.get("kind") == "duplicate_avoidance" for _, payload in applied):
                    evidence_id = None
            output.append({"id": f"ABM-{code}", "label": label, "implementation": implementation, "view": route,
                           "scenario": scenario, "evidence": evidence_id, "status": "Demonstrated" if evidence_id else "Implemented"})
        return output

    @app.get(f"{PREFIX}/settings")
    async def get_settings():
        preferences = await service.store.preference_map()
        size = await asyncio.to_thread(lambda: sum(path.stat().st_size for path in config.workspace.rglob("*") if path.is_file()))
        return {"configured": bool(config.nvidia_key), "model": service.provider.model, "source": service.provider.source,
                "default_ssim": .90, "memory_enabled": True, "reduced_motion": False,
                "default_budget": {"max_attempts": 5, "max_llm_calls": 12, "max_tools": 40, "timeout_seconds": 180},
                **preferences, "storage_bytes": size}

    @app.patch(f"{PREFIX}/settings")
    async def change_settings(request: SettingsUpdate):
        values = request.model_dump(exclude_none=True, mode="json")
        if "model" in values and (service.active or experiments.tasks):
            raise BusyError("Finish current work before changing the NVIDIA model.")
        for key, value in values.items():
            statement = sqlite_insert(settings).values(key=key, value=value)
            await service.store.write(statement.on_conflict_do_update(index_elements=["key"], set_={"value": value}))
        if "model" in values:
            service.provider.model = values["model"]
        return await get_settings()

    @app.get(f"{PREFIX}/providers/nvidia/models")
    async def discover_models():
        if not hasattr(service.provider, "models"):
            return {"models": [service.provider.model]}
        return {"models": await service.provider.models()}

    @app.post(f"{PREFIX}/providers/nvidia/test")
    async def nvidia_test():
        from .contracts import DirectPlan
        decision, usage = await service.provider.generate(
            "Propose a valid standalone JPEG strategy, quality 85. The image is opaque and scale must remain 100.",
            {"format": "JPEG", "scale_percent": 100}, DirectPlan,
        )
        return {"ok": True, "model": service.provider.model, "strategy": decision.strategy.model_dump(), "usage": usage}

    @app.websocket("/ws/v1/sessions/{session_id}")
    async def stream_session(websocket: WebSocket, session_id: UUID, after: int = 0):
        origin = websocket.headers.get("origin")
        if origin and origin not in ALLOWED_ORIGINS:
            return await websocket.close(code=1008)
        key = str(session_id)
        session = await service.store.get(sessions, key)
        if not session:
            return await websocket.close(code=1008)
        await websocket.accept()
        signal = service.store.signal(key)
        try:
            while True:
                signal.clear()
                entries = await service.store.timeline(key, max(after, 0))
                for entry in entries:
                    await websocket.send_json(entry)
                    after = entry["sequence"]
                if len(entries) == 500:
                    continue
                current = await service.store.get(sessions, key)
                if not current or current["status"] in TERMINAL:
                    # A terminal write could commit between the timeline and status reads.
                    for entry in await service.store.timeline(key, after):
                        await websocket.send_json(entry)
                    await websocket.close()
                    return
                try:
                    await asyncio.wait_for(signal.wait(), timeout=10)
                except TimeoutError:
                    await websocket.send_json({"type": "HEARTBEAT"})
        except (WebSocketDisconnect, OSError, RuntimeError):
            return

    @app.websocket("/ws/v1/evaluations/{evaluation_id}")
    async def stream_evaluation(websocket: WebSocket, evaluation_id: UUID, after: int = 0):
        origin = websocket.headers.get("origin")
        if origin and origin not in ALLOWED_ORIGINS:
            return await websocket.close(code=1008)
        key = str(evaluation_id)
        evaluation = await service.store.get(evaluations, key)
        if not evaluation:
            return await websocket.close(code=1008)
        await websocket.accept()
        try:
            previous = None
            while evaluation:
                report = await experiments.report(evaluation)
                state = (report["finished"], report["status"])
                if state != previous:
                    await websocket.send_json({"type": "EVALUATION_PROGRESS", "sequence": report["finished"],
                                               "status": report["status"], "total": report["total"]})
                    previous = state
                if evaluation["status"] != "RUNNING":
                    await websocket.close()
                    return
                await asyncio.sleep(1)
                evaluation = await service.store.get(evaluations, key)
        except (WebSocketDisconnect, OSError, RuntimeError):
            return

    dist = ROOT / "frontend" / "dist"
    if (dist / "index.html").exists():
        app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")

        @app.get("/{route:path}", include_in_schema=False)
        async def frontend(route: str):
            if route.startswith(("api/", "ws/")):
                raise HTTPException(404)
            return FileResponse(dist / "index.html")

    return app


app = create_app()
