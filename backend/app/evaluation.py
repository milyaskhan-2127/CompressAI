import asyncio
import logging
import platform
import random
import statistics

from sqlalchemy import insert, select, update

from .contracts import METHOD_LABELS, EvaluationRequest, Method, Objective
from .database import evaluations, sessions, timestamp, trials, uid
from .provider import PROMPT_VERSION

logger = logging.getLogger("compressai.evaluation")

class Experiment:
    def __init__(self, service):
        self.service = service
        self.store = service.store
        self.tasks = {}
        self.current = {}
        self.cancelled = set()

    async def initialize(self):
        await self.store.write(update(evaluations).where(evaluations.c.status == "RUNNING").values(status="INTERRUPTED"))

    async def start(self, request: EvaluationRequest) -> str:
        cases = {item["id"]: item for item in self.service.cases if item["split"] == "evaluation"}
        if not set(request.case_ids) <= cases.keys():
            raise ValueError("Select known held-out evaluation cases.")
        if self.tasks:
            raise ValueError("An evaluation is already active.")
        if hasattr(self.service.provider, "check_config"):
            self.service.provider.check_config()
        evaluation_id = uid()
        config = {
            **request.model_dump(mode="json"), "model": self.service.provider.model,
            "source": self.service.provider.source, "prompt_version": PROMPT_VERSION,
            "hardware": platform.platform(), "python": platform.python_version(), "random_seed": 20261218,
            "cases": [{key: value for key, value in cases[item].items() if key != "path"}
                      for item in dict.fromkeys(request.case_ids)],
        }
        combinations = [(case, method, repeat) for case in dict.fromkeys(request.case_ids)
                        for method in dict.fromkeys(request.methods) for repeat in range(1, request.repetitions + 1)]
        random.Random(config["random_seed"]).shuffle(combinations)
        async with self.store.writes, self.store.engine.begin() as connection:
            await connection.execute(insert(evaluations).values(
                id=evaluation_id, created_at=timestamp(), status="RUNNING", config=config,
            ))
            for case, method, repeat in combinations:
                await connection.execute(insert(trials).values(id=uid(), evaluation_id=evaluation_id,
                                                               case_id=case, method=method, repetition=repeat))
        self.launch(evaluation_id)
        return evaluation_id

    def launch(self, evaluation_id):
        task = asyncio.create_task(self.run(evaluation_id))
        self.tasks[evaluation_id] = task
        task.add_done_callback(lambda _: (self.tasks.pop(evaluation_id, None), self.current.pop(evaluation_id, None)))

    async def run(self, evaluation_id):
        evaluation = await self.store.get(evaluations, evaluation_id)
        rows = await self.store.rows(select(trials).where(trials.c.evaluation_id == evaluation_id))
        cases = {item["id"]: item for item in self.service.cases}
        status = "COMPLETED"
        try:
            for trial in rows:
                if evaluation_id in self.cancelled:
                    status = "CANCELLED"
                    break
                if trial["result"] is not None:
                    continue
                case = cases[trial["case_id"]]
                session_id = await self.create_case_session(case, trial["method"], budget=evaluation["config"]["budget"],
                                                            evaluation_id=evaluation_id, episodic=False)
                self.current[evaluation_id] = session_id
                await self.store.write(update(trials).where(trials.c.id == trial["id"]).values(session_id=session_id))
                task = await self.service.queue(session_id)
                result = await task
                if evaluation_id in self.cancelled:
                    status = "CANCELLED"
                    break
                await self.store.write(update(trials).where(trials.c.id == trial["id"]).values(result=result))
                if result["reason"] == "provider_error" and "HTTP 4" in (result.get("error") or ""):
                    status = "INTERRUPTED"
                    break
        except asyncio.CancelledError:
            status = "INTERRUPTED"
        except Exception:
            logger.exception("Evaluation %s interrupted", evaluation_id)
            status = "INTERRUPTED"
        finally:
            self.cancelled.discard(evaluation_id)
            await self.store.write(update(evaluations).where(evaluations.c.id == evaluation_id).values(status=status))

    async def resume(self, evaluation_id):
        previous = await self.store.get(evaluations, evaluation_id)
        if not previous or previous["status"] not in {"INTERRUPTED", "CANCELLED"} or self.tasks:
            raise ValueError("This evaluation cannot be resumed now.")
        if previous["config"]["model"] != self.service.provider.model:
            raise ValueError("Restore the original model before resuming the comparison.")
        await self.store.write(update(evaluations).where(evaluations.c.id == evaluation_id).values(status="RUNNING"))
        self.launch(evaluation_id)

    async def cancel(self, evaluation_id):
        if evaluation_id not in self.tasks:
            raise ValueError("This evaluation is inactive.")
        self.cancelled.add(evaluation_id)
        active = self.current.get(evaluation_id)
        if active in self.service.active:
            await self.service.cancel(active)

    async def create_case_session(self, case, method, *, budget=None, evaluation_id=None, episodic=None):
        session_id = await self.store.session(self.service.provider.source, evaluation_id)
        path = case["path"]
        with path.open("rb") as source:
            async def read(count):
                return await asyncio.to_thread(source.read, count)
            await self.service.upload(await self.store.get(sessions, session_id), path.name, read)
        payload = {**case["objective"], "method": method}
        if budget is not None:
            payload["budget"] = budget
        if episodic is not None:
            payload["episodic_memory"] = episodic
        await self.service.objective(await self.store.get(sessions, session_id), Objective.model_validate(payload))
        return session_id

    async def report(self, evaluation):
        rows = await self.store.rows(select(trials).where(trials.c.evaluation_id == evaluation["id"]))
        results = [row for row in rows if row["result"] is not None]
        return {**evaluation, "finished": len(results), "total": len(rows), "trials": rows, "comparison": aggregate(results)}


def aggregate(rows):
    output = []
    for method in Method:
        group = [row for row in rows if row["method"] == method]
        if not group:
            continue
        payloads = [row["result"] for row in group]
        agreements, strategy_agreement, size_variation, ssim_variation = [], [], [], []
        for case in {item["case_id"] for item in group}:
            selected = [row["result"] for row in group if row["case_id"] == case]
            pairs = [(first, second) for index, first in enumerate(selected) for second in selected[index + 1:]]
            agreements.extend(first["correct"] == second["correct"] for first, second in pairs)
            strategy_agreement.extend(
                first["candidate"]["strategy"] == second["candidate"]["strategy"]
                for first, second in pairs if first.get("candidate") and second.get("candidate")
            )
            metrics = [item["candidate"]["metrics"] for item in selected if item.get("candidate")]
            if len(metrics) > 1:
                size_variation.append(statistics.pstdev(item["bytes"] for item in metrics))
                ssim_variation.append(statistics.pstdev(item["ssim"] for item in metrics))
        output.append({
            "method": method, "label": METHOD_LABELS[method], "runs": len(group),
            "correctness": metric_mean(payloads, "correct"),
            "consistency": statistics.mean(agreements) if agreements else None,
            "strategy_agreement": statistics.mean(strategy_agreement) if strategy_agreement else None,
            "size_sd": statistics.mean(size_variation) if size_variation else None,
            "ssim_sd": statistics.mean(ssim_variation) if ssim_variation else None,
            **{key: metric_mean(payloads, key) for key in ("duration_ms", "reasoning_steps", "llm_calls", "tool_calls",
                                         "attempt_count", "candidate_count", "total_tokens", "branch_count",
                                         "reflection_count", "adaptation_count")},
        })
    return output


def metric_mean(payloads, key):
    values = [item[key] for item in payloads if item.get(key) is not None]
    return statistics.mean(values) if values else None
