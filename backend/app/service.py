import asyncio
import logging
import shutil
import time
from pathlib import Path

from sqlalchemy import insert, select

from .agents import AnalysisAgent, OptimizationAgent, SessionContext, StopRun
from .config import Config
from .contracts import Method, Objective
from .database import Store, images, sessions, uid
from .imaging import ImageValidationError, inspect
from .provider import NvidiaProvider, ProviderError

TERMINAL = {"SUCCEEDED", "UNMET_CONSTRAINTS", "CANCELLED", "FAILED"}
logger = logging.getLogger("compressai")


class BusyError(RuntimeError):
    pass


class Service:
    def __init__(self, config: Config, provider=None):
        self.config = config
        self.store = Store(config.workspace / "compressai.db")
        self.provider = provider or NvidiaProvider(config.nvidia_key, config.nvidia_url, config.nvidia_model)
        self.tasks: dict[str, asyncio.Task] = {}
        self.active: dict[str, SessionContext] = {}
        self.run_lock = asyncio.Lock()
        self.control = asyncio.Lock()
        self.examples = []
        self.cases = []

    def path(self, relative: str) -> Path:
        target = (self.config.workspace / relative).resolve()
        if not target.is_relative_to(self.config.workspace):
            raise ValueError("Invalid workspace image reference.")
        return target

    async def initialize(self):
        await self.store.initialize()
        previous = await self.store.rows(select(sessions).where(sessions.c.status.in_(["RUNNING", "QUEUED"])))
        for session in previous:
            await self.store.record(
                session["id"], session["source"], "SESSION_FAILED", "Server stopped during this run.",
                {"reason": "server_restarted"},
                session_changes={"status": "FAILED", "result": {"reason": "server_restarted"}},
            )
        preferences = await self.store.preference_map()
        if preferences.get("model") and self.provider.source == "live_nvidia":
            self.provider.model = preferences["model"]

    async def close(self):
        for context in self.active.values():
            context.cancel.set()
        if self.tasks:
            _, pending = await asyncio.wait(list(self.tasks.values()), timeout=30)
            for task in pending:
                task.cancel()
            await asyncio.gather(*pending, return_exceptions=True)
        if hasattr(self.provider, "close"):
            await self.provider.close()
        await self.store.engine.dispose()

    async def upload(self, session: dict, name: str, read):
        async with self.control:
            current = await self.store.get(sessions, session["id"])
            if not current or current["status"] != "CREATED":
                raise BusyError("An original image has already been saved.")
            image_id = uid()
            base = Path("sessions") / session["id"] / "original"
            from .imaging import EXTENSIONS
            suffix = Path(name).suffix.lower()
            if suffix not in EXTENSIONS:
                raise ImageValidationError("Choose a JPG, JPEG, PNG, or WebP file.")
            relative = base / f"{image_id}{suffix}"
            path = self.path(relative.as_posix())
            path.parent.mkdir(parents=True, exist_ok=True)
            partial = path.with_suffix(".part")
            byte_count = 0
            try:
                with partial.open("xb") as output:
                    while chunk := await read(256 * 1024):
                        byte_count += len(chunk)
                        if byte_count > self.config.max_bytes:
                            raise ImageValidationError("The upload exceeds the configured byte limit.")
                        output.write(chunk)
                profile = await asyncio.to_thread(inspect, partial, name, self.config.max_pixels)
                partial.replace(path)
                await self.store.write(insert(images).values(id=image_id, session_id=session["id"],
                                                              role="original", path=relative.as_posix(), profile=profile))
                await self.store.record(session["id"], session["source"], "IMAGE_UPLOADED", "Stored verified original.",
                                        {"image_id": image_id, "profile": profile}, session_changes={"status": "READY"})
            finally:
                partial.unlink(missing_ok=True)
            return {"id": image_id, **profile}

    async def objective(self, session: dict, objective: Objective):
        async with self.control:
            current = await self.store.get(sessions, session["id"])
            if not current or current["status"] != "READY":
                raise BusyError("Upload a verified image before saving an objective.")
            originals = await self.store.rows(select(images).where(images.c.session_id == session["id"], images.c.role == "original"))
            old = originals[0]["profile"]
            if objective.preserve_transparency and old["transparent"] and objective.output_format == "JPEG":
                raise ImageValidationError("Choose automatic, PNG or WebP to preserve transparency.")
            if objective.goal == "max_quality" and objective.target_bytes is None:
                objective.target_bytes = max(1, round(old["bytes"] * 0.60))
            await self.store.record(session["id"], session["source"], "OBJECTIVE_SAVED", "Saved optimization objective.",
                                    objective.model_dump(mode="json"), session_changes={"objective": objective.model_dump(mode="json")})
            return objective

    async def queue(self, session_id: str) -> asyncio.Task:
        async with self.control:
            session = await self.store.get(sessions, session_id)
            if not session or session["status"] != "READY" or session["objective"] is None:
                raise BusyError("The session needs one verified image and a saved objective.")
            objective = Objective.model_validate(session["objective"])
            limits = {
                "max_attempts": self.config.max_attempts, "max_llm_calls": self.config.max_llm_calls,
                "max_tools": self.config.max_tools, "timeout_seconds": self.config.session_timeout,
            }
            for limit, maximum in limits.items():
                if getattr(objective.budget, limit) > maximum:
                    raise ImageValidationError(f"{limit} exceeds the configured limit of {maximum}.")
            if hasattr(self.provider, "check_config"):
                self.provider.check_config()
            original = (await self.store.rows(select(images).where(
                images.c.session_id == session_id, images.c.role == "original",
            )))[0]
            await self.store.record(session_id, session["source"], "SESSION_QUEUED", "Waiting for execution.",
                                    session_changes={"status": "QUEUED"})
            context = SessionContext(self.store, self.config.workspace, session, original, objective, self.provider)
            task = asyncio.create_task(self.execute(context), name=f"compressai-{session_id}")
            self.tasks[session_id] = task
            self.active[session_id] = context
            task.add_done_callback(lambda _: (self.tasks.pop(session_id, None), self.active.pop(session_id, None)))
            return task

    async def execute(self, ctx: SessionContext):
        async with self.run_lock:
            ctx.started = time.perf_counter()
            selected = None
            error = None
            if ctx.cancel.is_set():
                return await self.finish(ctx, "CANCELLED", "cancel_requested", None)
            await ctx.emit("SESSION_STARTED", "Optimization started.", {
                "objective": ctx.objective.model_dump(mode="json"), "model": ctx.provider.model,
            }, changes={"status": "RUNNING"})
            if ctx.objective.method != Method.REFLECTION:
                await ctx.emit("AGENT_STATUS", "Reflection is inactive in this method.", {"status": "inactive"}, "reflection")
            status = "UNMET_CONSTRAINTS"
            optimization = OptimizationAgent()
            try:
                await AnalysisAgent().observe(ctx)
                selected, reason = await optimization.run(ctx, self.examples)
                ctx.checkpoint()
            except StopRun as stop:
                reason = str(stop)
                selected = await optimization.best(ctx, use_tool=False)
                if reason == "cancel_requested":
                    status = "CANCELLED"
            except ProviderError as failure:
                status, reason, error = "FAILED", "provider_error", str(failure)
                selected = await optimization.best(ctx, use_tool=False)
            except Exception:
                logger.exception("Run %s failed", ctx.id)
                status, reason, error = "FAILED", "execution_error", "An image tool or execution stage failed."
                selected = await optimization.best(ctx, use_tool=False)
            if status == "UNMET_CONSTRAINTS" and selected and selected["metrics"]["valid"]:
                status = "SUCCEEDED"
            if (ctx.source == "live_nvidia" and ctx.objective.episodic_memory and selected
                    and status in {"SUCCEEDED", "UNMET_CONSTRAINTS"}
                    and ctx.objective.method in {Method.REACT, Method.REFLECTION}
                    and (selected["metrics"]["valid"] or ctx.reflection)):
                experience = await ctx.memory.save(ctx.id, ctx.profile, ctx.objective, selected, ctx.reflection)
                await ctx.emit("MEMORY_SAVED" if experience else "MEMORY_SKIPPED",
                               "Saved an experience from the measured result." if experience else "Skipped a duplicated experience.",
                               {"experience": experience, "image_id": selected["image_id"]},
                               "reflection" if ctx.reflection else "optimization", artifact="memory")
            else:
                await ctx.emit("MEMORY_SKIPPED", "This run did not qualify for a reusable memory.",
                               {"source": ctx.source, "enabled": ctx.objective.episodic_memory, "status": status},
                               "optimization", artifact="memory")
            return await self.finish(ctx, status, reason, selected, error)

    async def finish(self, ctx, status, reason, candidate, error=None):
        result = {
            "candidate": candidate, "reason": reason, "error": error, "status": status,
            "model": ctx.provider.model, "source": ctx.source,
            "correct": status == "SUCCEEDED", "duration_ms": round((time.perf_counter() - ctx.started) * 1000, 2),
            "local_ms": ctx.local_ms, "provider_ms": ctx.provider_ms,
            "reasoning_steps": ctx.steps, "llm_calls": ctx.llm_calls, "tool_calls": ctx.tool_calls,
            "attempt_count": len(ctx.attempts), "candidate_count": ctx.proposal_count,
            "branch_count": ctx.branch_count, "reflection_count": ctx.reflections,
            "adaptation_count": ctx.adaptations,
            **{key: (sum(known) if (known := [item[key] for item in ctx.usage if item.get(key) is not None]) else None)
               for key in ("prompt_tokens", "completion_tokens", "total_tokens")},
        }
        if candidate:
            await ctx.emit("CANDIDATE_SELECTED", "Selected the highest-ranked eligible candidate.", candidate,
                           "optimization", artifact="selection")
        await ctx.emit("MEMORY_CLOSED", "Closed session working memory; the audit trail remains available.",
                       {"fingerprints": len(ctx.fingerprints)}, "optimization", artifact="memory")
        kind = {
            "SUCCEEDED": "SESSION_COMPLETED", "UNMET_CONSTRAINTS": "SESSION_UNMET",
            "CANCELLED": "SESSION_CANCELLED", "FAILED": "SESSION_FAILED",
        }[status]
        await ctx.emit(kind, status.replace("_", " ").capitalize(), result, artifact="result",
                       changes={"status": status, "result": result})
        return result

    async def cancel(self, session_id):
        async with self.control:
            ctx = self.active.get(session_id)
            if not ctx:
                raise BusyError("The session has no active operation to cancel.")
            ctx.cancel.set()
            await ctx.emit("CANCEL_REQUESTED", "Cancellation is pending at the next safe boundary.")

    async def delete(self, session_id):
        async with self.control:
            if session_id in self.active:
                raise BusyError("Cancel the active operation before removing the session.")
            from sqlalchemy import delete
            await self.store.write(delete(sessions).where(sessions.c.id == session_id))
            directory = self.path(f"sessions/{session_id}")
            if directory.is_dir():
                await asyncio.to_thread(shutil.rmtree, directory)
            self.store.notifications.pop(session_id, None)

    async def snapshot(self, session: dict) -> dict:
        found = await self.store.rows(select(images.c.id, images.c.role, images.c.profile)
                                      .where(images.c.session_id == session["id"]))
        return {**session, "images": found}
