import asyncio
import io
import time
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import select

from app.config import Config
from app.contracts import Branches, DirectPlan, Method, Objective, Plan, Review, Strategy
from app.database import Store, experiences
from app.imaging import ImageValidationError, encode, inspect, measure
from app.main import create_app
from app.memory import Memory


def png(transparent=False):
    image = Image.new("RGBA" if transparent else "RGB", (96, 90),
                      (40, 100, 190, 140) if transparent else (40, 100, 190))
    buffer = io.BytesIO()
    image.save(buffer, "PNG", compress_level=0)
    return buffer.getvalue()


def stages():
    return [{"name": label, "summary": "Explicit decision evidence for the fixture."} for label in
            ["Image properties", "Constraints", "Strategy", "Parameters", "Expected outcome"]]


class FixtureProvider:
    model = "fixture/image-policy"
    source = "automated_fixture"

    def __init__(self):
        self.calls = []

    async def generate(self, task, evidence, schema):
        self.calls.append((task, evidence, schema))
        await asyncio.sleep(.01)
        strategy = Strategy(format="WEBP", quality=88, lossless=True)
        if "Select the next" in task and len(evidence["measured_attempts"]) == 0:
            strategy = Strategy(format="JPEG", quality=10)
        proposal = Plan(strategy=strategy, stages=stages())
        if schema is Review:
            value = Review(diagnosis="The first encoding did not preserve identical pixels.",
                           recommendation="Use lossless WebP.", proposed=strategy,
                           lesson="Use lossless encoding at an SSIM floor of 1.")
        elif schema is Branches:
            value = Branches(branches=[
                Plan(strategy=Strategy(format="JPEG", quality=10), stages=stages()),
                Plan(strategy=Strategy(format="PNG", lossless=True), stages=stages()),
                proposal,
            ])
        elif schema is DirectPlan:
            value = DirectPlan(strategy=strategy)
        else:
            value = proposal
        return value, {"request_id": f"fixture-{len(self.calls)}", "total_tokens": 100,
                       "prompt_tokens": 70, "completion_tokens": 30}


@pytest.fixture
def local(tmp_path):
    provider = FixtureProvider()
    app = create_app(replace(Config(), workspace=tmp_path), provider, include_data=False)
    with TestClient(app) as client:
        app.state.service.examples = [
            {"id": f"example-{index}", "image": {"category": "graphic or screenshot", "transparent": False, "entropy": index},
             "measured": {"ssim": 1}, "strategy": {"format": "WEBP"}}
            for index in range(3)
        ]
        yield client, provider, app


def new_session(client, method, transparent=False, **objective):
    session = client.post("/api/v1/sessions").json()["id"]
    url = f"/api/v1/sessions/{session}"
    upload = client.post(f"{url}/image", files={"file": ("graphic.png", png(transparent), "image/png")})
    assert upload.status_code == 200, upload.text
    response = client.put(f"{url}/objective", json={
        "method": method, "minimum_ssim": 1, "goal": "min_size", "episodic_memory": False, **objective,
    })
    assert response.status_code == 200, response.text
    return url, session


def run_session(client, url):
    response = client.post(f"{url}/start")
    assert response.status_code == 202, response.text
    for _ in range(300):
        snapshot = client.get(url).json()
        if snapshot["status"] in {"SUCCEEDED", "UNMET_CONSTRAINTS", "CANCELLED", "FAILED"}:
            trace = client.get(f"{url}/events").json()
            assert [item["sequence"] for item in trace] == list(range(1, len(trace) + 1))
            return snapshot["result"], trace
        time.sleep(.02)
    pytest.fail("The session did not terminate.")


@pytest.mark.parametrize("method,expected,forbidden", [
    (Method.DIRECT, {"QUALITY_MEASURED"}, {"REFLECTION_CREATED", "FEW_SHOT_SELECTED", "REACT_REASON", "AGGREGATION"}),
    (Method.COT, {"DECISION_SUMMARY"}, {"REFLECTION_CREATED", "REACT_REASON", "FEW_SHOT_SELECTED"}),
    (Method.FEW_SHOT, {"FEW_SHOT_SELECTED"}, {"REFLECTION_CREATED", "REACT_REASON"}),
    (Method.CONSISTENCY, {"AGGREGATION", "PROPOSAL_CREATED"}, {"BRANCH_CREATED", "REFLECTION_CREATED"}),
    (Method.TREE, {"BRANCH_CREATED", "BRANCH_EVALUATED", "BRANCH_SELECTED"}, {"AGGREGATION", "REACT_REASON"}),
    (Method.REACT, {"REACT_REASON", "REACT_OBSERVE", "ADAPTATION_MEASURED"}, {"REFLECTION_CREATED"}),
    (Method.REFLECTION, {"REFLECTION_CREATED", "STRATEGY_REVISED", "ADAPTATION_MEASURED"}, {"AGGREGATION"}),
])
def test_real_tools_and_reasoning_policies(local, method, expected, forbidden):
    client, provider, _ = local
    url, _ = new_session(client, method)
    result, trace = run_session(client, url)
    kinds = {item["type"] for item in trace}
    assert result["status"] == "SUCCEEDED", result
    assert result["source"] == "automated_fixture"
    assert expected <= kinds and not forbidden & kinds
    assert {"MESSAGE_RECEIVED", "SHARED_STATE_READ", "SHARED_STATE_UPDATED", "OBSERVATION"} <= kinds
    assert result["candidate"]["metrics"]["ssim"] == 1
    file_id = result["candidate"]["image_id"]
    image = client.get(f"/api/v1/images/{file_id}/download")
    assert image.status_code == 200
    assert Image.open(io.BytesIO(image.content)).format == result["candidate"]["metrics"]["format"]
    if method in {Method.REACT, Method.REFLECTION}:
        assert result["attempt_count"] == 2
    if method == Method.CONSISTENCY:
        assert len(provider.calls) == 3
        assert [payload for _, payload, _ in provider.calls].count(provider.calls[0][1]) == 3
    if method == Method.COT:
        assert next(item for item in trace if item["type"] == "DECISION_SUMMARY")["payload"]["steps"] == 5


def test_validation_and_safe_unmet_download(local):
    client, _, _ = local
    invalid = client.post("/api/v1/sessions").json()["id"]
    for name, content in (("fake.jpg", png()), ("broken.png", b"broken file")):
        assert client.post(f"/api/v1/sessions/{invalid}/image",
                           files={"file": (name, content, "image/png")}).status_code == 422
    url, _ = new_session(client, Method.DIRECT, transparent=True, target_bytes=1)
    result, _ = run_session(client, url)
    assert result["status"] == "UNMET_CONSTRAINTS"
    assert "target_size" in result["candidate"]["metrics"]["failed_constraints"]
    candidate = f"/api/v1/images/{result['candidate']['image_id']}/download"
    assert client.get(candidate).status_code == 409
    assert client.get(candidate + "?acknowledge=true").status_code == 200


def test_replay_after_sequence_and_report(local):
    client, _, _ = local
    url, session = new_session(client, Method.DIRECT)
    result, trace = run_session(client, url)
    with client.websocket_connect(f"/ws/v1/sessions/{session}?after={len(trace) - 1}") as socket:
        event = socket.receive_json()
        assert event["type"] == "SESSION_COMPLETED"
        assert event["payload"]["candidate"] == result["candidate"]
    assert client.get(f"{url}/report").content.startswith(b"%PDF")
    assert len(client.get(f"{url}/report?format=json").json()["events"]) == len(trace)
    assert all(item["status"] != "Demonstrated" for item in client.get("/api/v1/coverage").json())


def test_preserve_alpha_and_lossless_metrics(tmp_path):
    source = tmp_path / "original.png"
    target = tmp_path / "candidate.webp"
    source.write_bytes(png(True))
    facts = inspect(source, source.name, 9000)
    assert facts["transparent"]
    encode(source, target, Strategy(format="WEBP", lossless=True))
    metrics = measure(source, target, Objective(minimum_ssim=1, goal="min_size"), facts)
    assert metrics["alpha_preserved"] and metrics["psnr_infinite"] and metrics["valid"]
    with pytest.raises(ImageValidationError):
        inspect(source, source.name, 1000)


def test_episodic_memory_survives_reopening_sqlite(tmp_path):
    async def exercise():
        store = Store(tmp_path / "memory.db")
        await store.initialize(migrations=False)
        sid = await store.session("automated_fixture")
        memory = Memory(store)
        profile = {"category": "graphic or screenshot", "transparent": False, "format": "PNG", "width": 100,
                   "height": 80, "entropy": 4, "edge_density": .10, "sha256": "first", "bytes": 12000}
        objective = Objective(goal="min_size")
        candidate = {"strategy": Strategy(format="WEBP", lossless=True).model_dump(),
                     "metrics": {"ssim": 1, "valid": True, "reduction_pct": 40}}
        assert await memory.save(sid, profile, objective, candidate, None)
        assert await memory.save(sid, profile, objective, candidate, None) is None
        await store.engine.dispose()
        reopened = Store(tmp_path / "memory.db")
        found, considered = await Memory(reopened).retrieve({**profile, "sha256": "second"}, objective, "later")
        assert considered == 1 and found[0]["score"] == 1
        assert found[0]["data"]["strategy"]["format"] == "WEBP"
        await reopened.clear_experience()
        assert not await reopened.rows(select(experiences))
        await reopened.engine.dispose()
    asyncio.run(exercise())
