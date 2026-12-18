import math

from sqlalchemy import select
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from .contracts import Objective, Strategy
from .database import Store, experiences, timestamp, uid
from .imaging import allowed


def similarity(left: dict, right: dict, objective: Objective, previous: dict) -> dict:
    def closeness(a, b, spread):
        return max(0.0, 1.0 - abs(a - b) / spread)

    def ratio(profile, target):
        return (target or profile["bytes"]) / profile["bytes"]

    return {
        "category": 0.20 * (left["category"] == right["category"]),
        "alpha": 0.15 * (left["transparent"] == right["transparent"]),
        "format": 0.10 * (left["format"] == right["format"]),
        "geometry": 0.075 * (
            closeness(math.log(left["width"] * left["height"]), math.log(right["width"] * right["height"]), 3)
            + closeness(left["width"] / left["height"], right["width"] / right["height"], 1.5)
        ),
        "features": 0.075 * (
            closeness(left["entropy"], right["entropy"], 8)
            + closeness(left["edge_density"], right["edge_density"], 0.30)
        ),
        "objective": 0.15 * (objective.goal == previous["goal"]),
        "thresholds": 0.05 * (
            closeness(objective.minimum_ssim, previous["minimum_ssim"], 0.25)
            + closeness(ratio(left, objective.target_bytes), ratio(right, previous.get("target_bytes")), 0.75)
        ),
    }


class Memory:
    def __init__(self, store: Store):
        self.store = store

    async def retrieve(self, profile: dict, objective: Objective, current_session: str) -> tuple[list[dict], int]:
        pool = await self.store.rows(select(experiences).order_by(experiences.c.created_at.desc()).limit(2000))
        matches = []
        for experience in pool:
            details = experience["data"]
            if experience["session_id"] == current_session or details["profile"]["sha256"] == profile["sha256"]:
                continue
            strategy = Strategy.model_validate(details["strategy"])
            if allowed(strategy, objective, profile):
                continue
            scores = similarity(profile, details["profile"], objective, details["objective"])
            score = sum(scores.values())
            if score >= 0.70:
                matches.append({**experience, "score": round(score, 4), "contributions": scores})
        matches.sort(key=lambda item: (-item["score"], item["id"]))
        return matches[:3], len(pool)

    async def save(self, session_id: str, profile: dict, objective: Objective, candidate: dict, review: dict | None):
        result = candidate["metrics"]
        strategy = Strategy.model_validate(candidate["strategy"])
        fingerprint = f"{profile['sha256']}:{objective.goal}:{objective.output_format}:{objective.target_bytes}:{objective.minimum_ssim}:{objective.preserve_resolution}:{objective.preserve_transparency}:{strategy.fingerprint()}"
        item = {
            "id": uid(), "session_id": session_id, "created_at": timestamp(), "fingerprint": fingerprint,
            "data": {
                "profile": profile, "objective": objective.model_dump(mode="json"),
                "strategy": candidate["strategy"], "measurements": result,
                "lesson": review["lesson"] if review else
                f"{strategy.format} achieved SSIM {result['ssim']:.3f} with {result['reduction_pct']:.1f}% reduction.",
                "review": review, "successful": result["valid"],
            },
        }
        statement = sqlite_insert(experiences).values(**item).on_conflict_do_nothing(index_elements=["fingerprint"])
        async with self.store.writes, self.store.engine.begin() as connection:
            execution = await connection.execute(statement)
        return item if execution.rowcount else None
