import asyncio
import time
from collections import defaultdict
from pathlib import Path

from sqlalchemy import insert

from . import imaging
from .contracts import AGENTS, Branches, DirectPlan, Method, Objective, Plan, Review, Strategy
from .database import Store, images, uid
from .memory import Memory
from .provider import InvalidDecision, Provider, ProviderError, RetryableProviderError


class StopRun(Exception):
    pass


class SessionContext:
    def __init__(self, store: Store, workspace: Path, session: dict, image: dict, objective: Objective, provider: Provider):
        self.store = store
        self.workspace = workspace
        self.id = session["id"]
        self.source = session["source"]
        self.objective = objective
        self.provider = provider
        self.image = image
        self.profile = dict(image["profile"])
        self.original = workspace / image["path"]
        self.memory = Memory(store)
        self.cancel = asyncio.Event()
        self.started = time.perf_counter()
        self.iteration = 0
        self.revision = 0
        self.state = {}
        self.inboxes = defaultdict(asyncio.Queue)
        self.attempts = []
        self.fingerprints = set()
        self.experiences = []
        self.reflection = None
        self.llm_calls = 0
        self.tool_calls = 0
        self.steps = 0
        self.branch_count = 0
        self.proposal_count = 0
        self.reflections = 0
        self.adaptations = 0
        self.usage = []
        self.local_ms = 0.0
        self.provider_ms = 0.0

    @property
    def remaining_seconds(self):
        return self.objective.budget.timeout_seconds - (time.perf_counter() - self.started)

    def checkpoint(self):
        if self.cancel.is_set():
            raise StopRun("cancel_requested")
        if self.remaining_seconds <= 0:
            raise StopRun("session_timeout")

    async def emit(self, kind, summary, payload=None, agent=None, *, correlation=None, artifact=None, changes=None):
        return await self.store.record(
            self.id, self.source, kind, summary, payload, agent, self.iteration,
            correlation, artifact, changes,
        )

    async def shared(self, agent, reason, **updated):
        self.revision += 1
        diff = {key: {"previous": self.state.get(key), "value": value} for key, value in updated.items()}
        self.state.update(updated)
        await self.emit("SHARED_STATE_UPDATED", reason, {"revision": self.revision, "diff": diff}, agent, artifact="state")

    async def read_state(self, agent, field):
        await self.emit("SHARED_STATE_READ", f"Read {field.replace('_', ' ')} from shared memory.",
                        {"field": field, "revision": self.revision}, agent)
        return self.state[field]

    async def send(self, sender, receiver, kind, summary, data, correlation=None):
        message_id = uid()
        message = {
            "message_id": message_id, "sender": sender, "receiver": receiver, "message_type": kind,
            "data": data, "delivery_status": "queued", "correlation_id": correlation or message_id,
        }
        await self.emit("MESSAGE_SENT", summary, message, sender,
                        correlation=message["correlation_id"], artifact="message")
        await self.inboxes[receiver].put((message, summary))
        return message["correlation_id"]

    async def receive(self, receiver, kind):
        message, summary = self.inboxes[receiver].get_nowait()
        if message["message_type"] != kind:
            raise RuntimeError("The receiving agent got an unexpected message type.")
        await self.emit("MESSAGE_RECEIVED", summary, {**message, "delivery_status": "processed"}, receiver,
                        correlation=message["correlation_id"], artifact="message")
        return message

    async def tool(self, owner, name, params, fn, *args):
        self.checkpoint()
        if name not in AGENTS[owner]["tools"]:
            raise RuntimeError("Tool is unavailable to this agent.")
        if self.tool_calls >= self.objective.budget.max_tools:
            raise StopRun("tool_budget")
        self.tool_calls += 1
        tool_id = uid()
        start = time.perf_counter()
        await self.emit("TOOL_STARTED", f"Running {name.replace('_', ' ')}", {
            "tool_id": tool_id, "tool": name, "inputs": params,
        }, owner, correlation=tool_id)
        try:
            result = await asyncio.to_thread(fn, *args)
        except (OSError, ValueError, RuntimeError) as exc:
            await self.emit("TOOL_FAILED", "Local image tool failed.", {
                "tool_id": tool_id, "tool": name, "error": type(exc).__name__,
            }, owner, correlation=tool_id, artifact="tool")
            raise
        finally:
            elapsed = round((time.perf_counter() - start) * 1000, 2)
            self.local_ms += elapsed
        await self.emit("TOOL_COMPLETED", f"Completed {name.replace('_', ' ')}", {
            "tool_id": tool_id, "tool": name, "inputs": params, "output": result, "duration_ms": elapsed,
        }, owner, correlation=tool_id, artifact="tool")
        return result

    async def infer(self, owner, name, task, evidence, schema):
        corrections = 0
        retries = 0
        allowed_tools = AGENTS[owner]["tools"]
        if name not in allowed_tools:
            raise RuntimeError("Inference tool is unavailable to this agent.")
        while True:
            self.checkpoint()
            if self.llm_calls >= self.objective.budget.max_llm_calls:
                raise StopRun("llm_budget")
            if self.tool_calls >= self.objective.budget.max_tools:
                raise StopRun("tool_budget")
            self.llm_calls += 1
            self.tool_calls += 1
            call_id = uid()
            await self.emit("TOOL_STARTED", f"Requesting {name.replace('_', ' ')}", {
                "tool_id": call_id, "tool": name, "model": self.provider.model,
                "inputs": {"task": task, "evidence": evidence, "schema": schema.__name__},
            }, owner, correlation=call_id)
            initiated = time.perf_counter()
            try:
                async with asyncio.timeout(self.remaining_seconds):
                    result, usage = await self.provider.generate(task, evidence, schema)
            except (InvalidDecision, RetryableProviderError, ProviderError, TimeoutError) as exc:
                timing = getattr(exc, "usage", None)
                if timing:
                    self.usage.append(timing)
                await self.emit("TOOL_FAILED", "Inference did not produce a usable decision.", {
                    "tool_id": call_id, "tool": name, "error": str(exc) or "Session timeout.", "usage": timing,
                }, owner, correlation=call_id, artifact="tool")
                if isinstance(exc, InvalidDecision) and corrections < 1:
                    corrections += 1
                    task += f" Correct the validation failure and return a valid object. {exc}"
                elif isinstance(exc, RetryableProviderError) and retries < 2:
                    retries += 1
                    if exc.delay >= self.remaining_seconds:
                        raise StopRun("session_timeout") from None
                    try:
                        await asyncio.wait_for(self.cancel.wait(), timeout=exc.delay)
                    except TimeoutError:
                        pass
                elif isinstance(exc, TimeoutError):
                    raise StopRun("session_timeout") from None
                else:
                    raise
            else:
                self.usage.append(usage)
                await self.emit("TOOL_COMPLETED", f"Received {name.replace('_', ' ')}", {
                    "tool_id": call_id, "tool": name, "output": result.model_dump(mode="json"), "usage": usage,
                    "duration_ms": round((time.perf_counter() - initiated) * 1000, 2),
                }, owner, correlation=call_id, artifact="tool")
                return result
            finally:
                self.provider_ms += round((time.perf_counter() - initiated) * 1000, 2)

    async def decision(self, owner, label, data, steps=1):
        self.steps += steps
        await self.emit("DECISION_SUMMARY", label, {**data, "steps": steps}, owner, artifact="reasoning")

    def evidence(self, *, history=False) -> dict:
        profile = {k: v for k, v in self.profile.items() if k not in {"name", "sha256"}}
        data = {"image": profile, "objective": self.objective.model_dump(mode="json")}
        if history:
            data["measured_attempts"] = [{
                "strategy": attempt["strategy"],
                "metrics": {key: attempt["metrics"][key] for key in ("bytes", "ssim", "valid", "failed_constraints")},
            } for attempt in self.attempts]
            data["excluded_fingerprints"] = sorted(self.fingerprints)
        return data


class AnalysisAgent:
    async def observe(self, ctx: SessionContext):
        agent = "analysis"
        await ctx.emit("AGENT_STATUS", "Analyzing the uploaded image", {"status": "active"}, agent)
        measured = await ctx.tool(agent, "inspect_image", {"image_id": ctx.image["id"]},
                                  imaging.inspect, ctx.original, ctx.profile["name"], ctx.profile["width"] * ctx.profile["height"])
        features = await ctx.tool(agent, "analyze_complexity", {"image_id": ctx.image["id"]}, imaging.complexity, ctx.original)
        ctx.profile = {**measured, **features}
        await ctx.shared(agent, "Recorded verified image observations.", profile=ctx.profile)
        await ctx.emit("OBSERVATION", "Image metadata and complexity measured.", ctx.profile, agent, artifact="observation")
        if ctx.objective.episodic_memory:
            ctx.experiences, pool = await ctx.memory.retrieve(ctx.profile, ctx.objective, ctx.id)
            await ctx.emit("MEMORY_RETRIEVED", f"Found {len(ctx.experiences)} relevant episodic experiences.", {
                "considered": pool, "matches": ctx.experiences, "minimum_similarity": 0.70,
                "query": ctx.evidence()["image"],
            }, agent, artifact="memory")
        else:
            await ctx.emit("MEMORY_SKIPPED", "Episodic retrieval is disabled for this run.", {}, agent, artifact="memory")
        await ctx.send(agent, "optimization", "observation", "Image profile is ready for strategy selection.", {
            "profile": ctx.profile, "experience_ids": [item["id"] for item in ctx.experiences],
        })
        await ctx.emit("AGENT_STATUS", "Image analysis complete", {"status": "done"}, agent)


class CompressionAgent:
    async def compress(self, ctx: SessionContext, strategy: Strategy):
        agent = "compression"
        incoming = await ctx.receive(agent, "execution_request")
        strategy = Strategy.model_validate(incoming["data"]["strategy"])
        reason = imaging.allowed(strategy, ctx.objective, await ctx.read_state(agent, "profile"))
        if reason:
            await ctx.emit("STRATEGY_REJECTED", reason, {"strategy": strategy.model_dump()}, agent)
            return None
        await ctx.emit("AGENT_STATUS", f"Encoding {strategy.format}", {"status": "active"}, agent)
        image_id = uid()
        relative = Path("sessions") / ctx.id / "candidates" / f"{image_id}{imaging.SUFFIX[strategy.format]}"
        profile = await ctx.tool(agent, "encode_image", strategy.model_dump(), imaging.encode,
                                 ctx.original, ctx.workspace / relative, strategy)
        await ctx.store.write(insert(images).values(id=image_id, session_id=ctx.id, role="candidate",
                                                   path=relative.as_posix(), profile=profile))
        await ctx.send(agent, "quality", "candidate", f"{strategy.format} candidate generated.",
                       {"image_id": image_id, "strategy": strategy.model_dump(), "profile": profile},
                       incoming["correlation_id"])
        await ctx.emit("AGENT_STATUS", "Candidate encoded", {"status": "ready"}, agent)
        return image_id, relative


class QualityAgent:
    async def evaluate(self, ctx: SessionContext, destination: Path):
        agent = "quality"
        message = await ctx.receive(agent, "candidate")
        await ctx.emit("AGENT_STATUS", "Measuring candidate quality", {"status": "active"}, agent)
        metrics = await ctx.tool(agent, "measure_quality", {"image_id": message["data"]["image_id"]}, imaging.measure,
                                 ctx.original, destination, ctx.objective, ctx.profile)
        attempt = {**message["data"], "metrics": metrics, "iteration": ctx.iteration}
        await ctx.emit("QUALITY_MEASURED", "Candidate passed all constraints." if metrics["valid"]
                       else "Candidate missed one or more constraints.", attempt, agent, artifact="attempt")
        await ctx.send(agent, "optimization", "quality_report", "Measured candidate feedback is ready.", attempt,
                       message["correlation_id"])
        await ctx.emit("AGENT_STATUS", "Candidate measurements recorded", {"status": "ready"}, agent)
        return attempt


class ReflectionAgent:
    async def reflect(self, ctx: SessionContext, attempt: dict) -> Review:
        agent = "reflection"
        await ctx.receive(agent, "reflection_request")
        await ctx.emit("AGENT_STATUS", "Reviewing measured constraint failures", {"status": "active"}, agent)
        evidence = {**ctx.evidence(history=True), "candidate": attempt}
        review = await ctx.infer(agent, "review_failure",
                                 "Diagnose the measured weakness. Recommend a specific untried revised strategy and reusable lesson.",
                                 evidence, Review)
        details = {**review.model_dump(mode="json"), "previous": attempt["strategy"], "metrics": attempt["metrics"]}
        ctx.reflections += 1
        await ctx.decision(agent, "Reviewed the measured weakness", details)
        await ctx.emit("REFLECTION_CREATED", review.diagnosis, details, agent, artifact="reflection")
        await ctx.send(agent, "optimization", "reflection", "A measured weakness and proposed revision are available.", details)
        await ctx.emit("AGENT_STATUS", "Reflection delivered", {"status": "ready"}, agent)
        return review


class OptimizationAgent:
    def __init__(self):
        self.compression = CompressionAgent()
        self.quality = QualityAgent()
        self.reflection = ReflectionAgent()

    async def plan(self, ctx, task, evidence, schema=Plan):
        await ctx.emit("AGENT_STATUS", "Selecting a compression strategy", {"status": "active"}, "optimization")
        proposal = await ctx.infer("optimization", "plan_strategy", task, evidence, schema)
        ctx.proposal_count += 1
        stages = [item.model_dump() for item in proposal.stages] if isinstance(proposal, Plan) else []
        await ctx.decision("optimization", "Selected parameters from the current evidence", {
            "strategy": proposal.strategy.model_dump(), "stages": stages,
        }, max(1, len(stages)))
        return proposal.strategy

    async def apply_experience(self, ctx: SessionContext, proposed: Strategy) -> Strategy:
        for match in ctx.experiences:
            measured = match["data"]["measurements"]
            profile = match["data"]["profile"]
            if not match["data"]["successful"] or match["score"] < .85:
                continue
            if measured["ssim"] < ctx.objective.minimum_ssim:
                continue
            estimated_size = measured["bytes"] * ctx.profile["bytes"] / profile["bytes"]
            if ctx.objective.target_bytes is not None and estimated_size > ctx.objective.target_bytes:
                continue
            reference = Strategy.model_validate(match["data"]["strategy"])
            if imaging.allowed(reference, ctx.objective, ctx.profile):
                continue
            if reference.fingerprint() == proposed.fingerprint():
                await ctx.emit("MEMORY_CONFIRMED", "The eligible experience confirmed the planned strategy.", {
                    "experience_id": match["id"], "strategy": proposed.model_dump(),
                }, "optimization", artifact="memory")
                return proposed
            await ctx.emit("MEMORY_APPLIED", "A compatible measured experience changed the first strategy.", {
                "experience_id": match["id"], "previous_strategy": proposed.model_dump(),
                "strategy": reference.model_dump(), "estimated_bytes": round(estimated_size),
                "lesson": match["data"]["lesson"], "iteration": ctx.iteration + 1,
            }, "optimization", artifact="memory")
            return reference
        return proposed

    async def candidate(self, ctx, strategy):
        ctx.checkpoint()
        if ctx.iteration >= ctx.objective.budget.max_attempts:
            raise StopRun("attempt_budget")
        fingerprint = strategy.fingerprint()
        await ctx.emit("MEMORY_READ", "Checked earlier strategy fingerprints.", {
            "fingerprint": fingerprint, "known": fingerprint in ctx.fingerprints,
        }, "optimization", artifact="memory")
        if fingerprint in ctx.fingerprints:
            await ctx.emit("MEMORY_APPLIED", "Skipped a strategy already measured in this session.", {
                "kind": "duplicate_avoidance", "fingerprint": fingerprint, "strategy": strategy.model_dump(),
            }, "optimization", artifact="memory")
            return None
        reason = imaging.allowed(strategy, ctx.objective, ctx.profile)
        if reason:
            await ctx.emit("STRATEGY_REJECTED", reason, {"strategy": strategy.model_dump()}, "optimization")
            return None
        ctx.fingerprints.add(fingerprint)
        ctx.iteration += 1
        await ctx.emit("ITERATION_STARTED", f"Compression attempt {ctx.iteration}", {
            "iteration": ctx.iteration, "maximum": ctx.objective.budget.max_attempts,
            "strategy": strategy.model_dump(), "remaining_llm": ctx.objective.budget.max_llm_calls - ctx.llm_calls,
            "remaining_tools": ctx.objective.budget.max_tools - ctx.tool_calls,
        }, "optimization", artifact="strategy")
        await ctx.send("optimization", "compression", "execution_request", "Execute the validated strategy.",
                       {"strategy": strategy.model_dump()})
        _, relative = await self.compression.compress(ctx, strategy)
        await self.quality.evaluate(ctx, ctx.workspace / relative)
        feedback = await ctx.receive("optimization", "quality_report")
        attempt = feedback["data"]
        ctx.attempts.append(attempt)
        best = await self.best(ctx, use_tool=False)
        await ctx.shared("optimization", "Recorded measured attempt and current candidate ranking.",
                         last_result=attempt, best_candidate=best)
        await ctx.emit("MEMORY_UPDATED", "Added measured outcome to current-session memory.", {
            "fingerprint": fingerprint, "image_id": attempt["image_id"],
            "failed_constraints": attempt["metrics"]["failed_constraints"],
        }, "optimization", artifact="memory")
        await ctx.emit("ITERATION_COMPLETED", f"Attempt {ctx.iteration} measured", attempt, "optimization")
        return attempt

    async def best(self, ctx, *, use_tool=True):
        safe = [candidate for candidate in ctx.attempts if candidate["metrics"]["safe"]]
        if not safe:
            return None
        def choose():
            return min(safe, key=lambda item: imaging.rank(item, ctx.objective, ctx.profile))
        if use_tool:
            return await ctx.tool("optimization", "rank_candidates",
                                  {"image_ids": [item["image_id"] for item in safe]}, choose)
        return choose()

    async def run(self, ctx, examples):
        observation = await ctx.receive("optimization", "observation")
        ctx.profile = observation["data"]["profile"]
        await ctx.emit("MEMORY_CREATED", "Opened session-scoped strategy memory.", {
            "scope": "current_session", "strategy_count": 0,
        }, "optimization", artifact="memory")
        method = ctx.objective.method
        dispatch = {
            Method.DIRECT: self.direct,
            Method.COT: self.cot,
            Method.FEW_SHOT: self.few_shot,
            Method.CONSISTENCY: self.consistency,
            Method.TREE: self.tree,
            Method.REACT: self.react,
            Method.REFLECTION: self.react,
        }
        reason = await dispatch[method](ctx, examples)
        return await self.best(ctx), reason

    async def direct(self, ctx, _examples):
        strategy = await self.plan(ctx, "Select one direct compression strategy. Return only the strategy fields.", ctx.evidence(), DirectPlan)
        await self.candidate(ctx, strategy)
        return "single_strategy_evaluated"

    async def cot(self, ctx, _examples):
        strategy = await self.plan(ctx, STAGED_TASK, ctx.evidence())
        await self.candidate(ctx, strategy)
        return "structured_strategy_evaluated"

    async def few_shot(self, ctx, examples):
        available = sorted(examples, key=lambda item: (
            item["image"]["category"] != ctx.profile["category"],
            item["image"]["transparent"] != ctx.profile["transparent"],
            abs(item["image"]["entropy"] - ctx.profile["entropy"]),
        ))[:3]
        if len(available) < 3:
            raise ProviderError("Few-Shot CoT requires three measured examples. Generate the local datasets first.")
        await ctx.emit("FEW_SHOT_SELECTED", "Selected three measured development examples.", {
            "examples": [{**item, "relevance": "Ranked by category, transparency and entropy."} for item in available],
        }, "optimization", artifact="reasoning")
        strategy = await self.plan(ctx, STAGED_TASK, {**ctx.evidence(), "examples": available})
        await self.candidate(ctx, strategy)
        return "few_shot_strategy_evaluated"

    async def consistency(self, ctx, _examples):
        proposals = []
        evidence = ctx.evidence()
        for index in range(3):
            item = await self.plan(ctx, STAGED_TASK, evidence)
            if not imaging.allowed(item, ctx.objective, ctx.profile):
                proposals.append(item)
            await ctx.emit("PROPOSAL_CREATED", f"Independent proposal {index + 1}", {
                "index": index + 1, "strategy": item.model_dump(), "request_id": ctx.usage[-1].get("request_id"),
            }, "optimization", artifact="reasoning")
        groups = defaultdict(list)
        for strategy in proposals:
            quality_band = strategy.quality // 15 if strategy.format != "PNG" and not strategy.lossless else 0
            groups[(strategy.format, strategy.lossless, strategy.scale_percent, quality_band)].append(strategy)
        if not groups:
            return "no_permitted_proposal"
        votes = max(map(len, groups.values()))
        medoids = [sorted(group, key=lambda strategy: strategy.quality)[(len(group) - 1) // 2]
                   for group in groups.values() if len(group) == votes]
        await ctx.emit("AGGREGATION", "Selected the highest-agreement valid group; ties use measured results.", {
            "groups": [{"key": list(key), "votes": len(group)} for key, group in groups.items()],
            "medoids": [strategy.model_dump() for strategy in medoids], "votes": votes,
        }, "optimization", artifact="reasoning")
        ctx.steps += 1
        for strategy in medoids[:ctx.objective.budget.max_attempts]:
            await self.candidate(ctx, strategy)
        return "independent_proposals_aggregated"

    async def tree(self, ctx, _examples):
        response = await ctx.infer("optimization", "plan_strategy",
                                   "Generate distinct encoder or parameter-family paths. Return two to three branches.",
                                   ctx.evidence(), Branches)
        ctx.proposal_count += len(response.branches)
        evaluated = []
        by_image = {}
        for branch in response.branches[:ctx.objective.budget.max_attempts]:
            node = await self.branch(ctx, branch.strategy, None, 1)
            if node[1]:
                evaluated.append(node)
                by_image[node[1]["image_id"]] = node[0]
        evaluated.sort(key=lambda node: imaging.rank(node[1], ctx.objective, ctx.profile))
        for index, (node_id, attempt) in enumerate(evaluated):
            remaining = ctx.objective.budget.max_attempts - ctx.iteration
            metrics = attempt["metrics"]
            if index >= 2 or remaining <= 0 or not metrics["safe"]:
                await ctx.emit("BRANCH_PRUNED", "Lower-ranked, structurally unsafe or outside the branch budget.", {
                    "node_id": node_id, "metrics": metrics,
                }, "optimization", artifact="tree")
                continue
            refined = await self.plan(ctx, "Refine this branch using its measured output. Keep its encoder family.",
                                      {**ctx.evidence(history=True), "parent": attempt})
            child_id, child = await self.branch(ctx, refined, node_id, 2, parent_format=attempt["strategy"]["format"])
            if child:
                by_image[child["image_id"]] = child_id
        selected = await self.best(ctx, use_tool=False)
        if selected:
            await ctx.emit("BRANCH_SELECTED", "Selected the best measured branch.", {
                "node_id": by_image[selected["image_id"]], "image_id": selected["image_id"],
            }, "optimization", artifact="tree")
        return "branch_search_complete"

    async def branch(self, ctx, strategy, parent, depth, *, parent_format=None):
        node = uid()
        ctx.branch_count += 1
        ctx.steps += 1
        await ctx.emit("BRANCH_CREATED", f"Exploring depth {depth} · {strategy.format}", {
            "node_id": node, "parent_id": parent, "depth": depth, "strategy": strategy.model_dump(),
        }, "optimization", artifact="tree")
        result = None
        if parent_format is None or strategy.format == parent_format:
            result = await self.candidate(ctx, strategy)
        kind = "BRANCH_EVALUATED" if result else "BRANCH_PRUNED"
        await ctx.emit(kind, "Measured the branch." if result else "Branch repeated a prior action or violated its constraints.", {
            "node_id": node, "result": result, "depth": depth,
        }, "optimization", artifact="tree")
        return node, result

    async def react(self, ctx, _examples):
        previous = None
        recommendation = None
        stale = 0
        misses = 0
        best_rank = None
        while ctx.iteration < ctx.objective.budget.max_attempts:
            ctx.checkpoint()
            evidence = ctx.evidence(history=True)
            if recommendation:
                evidence["reflection"] = recommendation.model_dump()
            strategy = await self.plan(
                ctx, "Select the next untried compression action. Use measurements to revise parameters. "
                "Return concise named decision stages.", evidence,
            )
            if not previous and ctx.experiences:
                strategy = await self.apply_experience(ctx, strategy)
            if previous and strategy.fingerprint() not in ctx.fingerprints and not imaging.allowed(strategy, ctx.objective, ctx.profile):
                ctx.adaptations += 1
                await ctx.emit("STRATEGY_REVISED", "Revised the next action from measured feedback.", {
                    "previous": previous["strategy"], "revised": strategy.model_dump(),
                    "trigger": previous["metrics"]["failed_constraints"],
                    "expected": recommendation.recommendation if recommendation else "Improve the objective using the measured trade-off.",
                }, "optimization", artifact="adaptation")
            await ctx.emit("REACT_REASON", "Selected the next action.", {"strategy": strategy.model_dump()}, "optimization")
            candidate = await self.candidate(ctx, strategy)
            if not candidate:
                misses += 1
                if misses >= 2:
                    return "no_unexplored_proposal"
                continue
            misses = 0
            await ctx.emit("REACT_OBSERVE", "Observed the executed action's measured result.", candidate,
                           "optimization", artifact="reasoning")
            if previous:
                await ctx.emit("ADAPTATION_MEASURED", "Compared the revised execution with the preceding result.", {
                    "previous": previous["metrics"], "current": candidate["metrics"], "image_id": candidate["image_id"],
                    "revised_strategy": candidate["strategy"], "previous_strategy": previous["strategy"],
                }, "optimization", artifact="adaptation")
            if candidate["metrics"]["valid"]:
                return "objective_satisfied"
            measurement_rank = imaging.rank(candidate, ctx.objective, ctx.profile)[:-1]
            if best_rank is None or measurement_rank < best_rank:
                best_rank, stale = measurement_rank, 0
            else:
                stale += 1
            if stale >= 2:
                return "no_measurable_improvement"
            if ctx.iteration >= ctx.objective.budget.max_attempts:
                break
            previous = candidate
            if ctx.objective.method == Method.REFLECTION:
                await ctx.send("optimization", "reflection", "reflection_request", "Review the measured constraint failures.", candidate)
                recommendation = await self.reflection.reflect(ctx, candidate)
                message = await ctx.receive("optimization", "reflection")
                ctx.reflection = message["data"]
        return "attempt_budget"


STAGED_TASK = (
    "Select one strategy. Give exactly five concise decision summaries with unique names: "
    "Image properties, Constraints, Strategy, Parameters, Expected outcome."
)
