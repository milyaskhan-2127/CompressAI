from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Method(StrEnum):
    DIRECT = "input_output"
    COT = "cot"
    FEW_SHOT = "few_shot"
    CONSISTENCY = "self_consistency"
    TREE = "tree_of_thought"
    REACT = "react"
    REFLECTION = "react_reflection"


METHOD_LABELS = dict(zip(Method, [
    "Input–Output", "Chain of Thought", "Few-Shot CoT", "CoT + Self-Consistency",
    "Tree of Thought", "ReAct", "ReAct + Reflection",
]))

AGENTS = {
    "analysis": {"name": "Image Analysis", "color": "#4478A3", "tools": ["inspect_image", "analyze_complexity"]},
    "compression": {"name": "Compression", "color": "#367C78", "tools": ["encode_image"]},
    "quality": {"name": "Quality Evaluation", "color": "#527A57", "tools": ["measure_quality"]},
    "optimization": {"name": "Optimization", "color": "#75659B", "tools": ["rank_candidates", "plan_strategy"]},
    "reflection": {"name": "Reflection", "color": "#9A694C", "tools": ["review_failure"]},
}

Format = Literal["JPEG", "PNG", "WEBP"]


class Budget(Model):
    max_attempts: int = Field(5, ge=1, le=5)
    max_llm_calls: int = Field(12, ge=1, le=12)
    max_tools: int = Field(40, ge=4, le=40)
    timeout_seconds: int = Field(180, ge=10, le=180)


class Objective(Model):
    goal: Literal["max_quality", "min_size"] = "max_quality"
    target_bytes: int | None = Field(None, ge=1)
    minimum_ssim: float = Field(0.90, ge=0, le=1)
    output_format: Literal["AUTO", "JPEG", "PNG", "WEBP"] = "AUTO"
    preserve_resolution: bool = True
    preserve_transparency: bool = True
    method: Method = Method.REFLECTION
    episodic_memory: bool = True
    budget: Budget = Field(default_factory=Budget)


class Strategy(Model):
    format: Format
    quality: int = Field(85, ge=1, le=100)
    lossless: bool = False
    scale_percent: Literal[100, 90, 80, 70, 60, 50] = 100
    effort: int = Field(4, ge=0, le=6)
    progressive: bool = True

    @model_validator(mode="after")
    def check_format(self):
        if self.format == "JPEG" and (self.lossless or not 10 <= self.quality <= 95):
            raise ValueError("JPEG requires lossy encoding and quality between 10 and 95.")
        if self.format == "PNG" and not self.lossless:
            raise ValueError("PNG is always lossless.")
        return self

    def fingerprint(self) -> str:
        if self.format == "PNG":
            return f"PNG:{self.scale_percent}:{self.effort}"
        if self.format == "JPEG":
            return f"JPEG:{self.scale_percent}:{self.quality}:{int(self.progressive)}"
        return f"WEBP:{self.scale_percent}:{self.quality}:{int(self.lossless)}:{self.effort}"


class Stage(Model):
    name: Literal["Image properties", "Constraints", "Strategy", "Parameters", "Expected outcome"]
    summary: str = Field(min_length=1, max_length=450)


class DirectPlan(Model):
    strategy: Strategy


class Plan(DirectPlan):
    stages: list[Stage] = Field(min_length=1, max_length=5)
    experience_id: str | None = Field(None, max_length=50)


class Branches(Model):
    branches: list[Plan] = Field(min_length=2, max_length=3)


class Review(Model):
    diagnosis: str = Field(min_length=1, max_length=450)
    recommendation: str = Field(min_length=1, max_length=450)
    proposed: Strategy
    lesson: str = Field(min_length=1, max_length=300)


class EvaluationRequest(Model):
    name: str = Field("Comparative evaluation", min_length=1, max_length=100)
    case_ids: list[str] = Field(min_length=1, max_length=50)
    methods: list[Method] = Field(default_factory=lambda: list(Method), min_length=1, max_length=7)
    repetitions: int = Field(3, ge=1, le=5)
    budget: Budget = Field(default_factory=Budget)


class SettingsUpdate(Model):
    default_ssim: float | None = Field(None, ge=0, le=1)
    memory_enabled: bool | None = None
    reduced_motion: bool | None = None
    default_budget: Budget | None = None
    model: str | None = Field(None, pattern=r"^[a-zA-Z0-9_.-]+/[a-zA-Z0-9_.-]+$")
