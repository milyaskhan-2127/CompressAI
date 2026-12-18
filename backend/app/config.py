import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")


@dataclass(frozen=True)
class Config:
    workspace: Path = field(default_factory=lambda: (ROOT / os.environ.get("WORKSPACE_PATH", "workspace")).resolve())
    nvidia_key: str = os.environ.get("NVIDIA_API_KEY", "")
    nvidia_url: str = os.environ.get("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1")
    nvidia_model: str = os.environ.get("NVIDIA_MODEL", "")
    max_bytes: int = int(os.environ.get("MAX_UPLOAD_MB", "25")) * 1024**2
    max_pixels: int = int(os.environ.get("MAX_IMAGE_PIXELS", "25000000"))
    max_attempts: int = int(os.environ.get("MAX_ITERATIONS", "5"))
    max_llm_calls: int = int(os.environ.get("MAX_LLM_CALLS", "12"))
    max_tools: int = int(os.environ.get("MAX_TOOL_CALLS", "40"))
    session_timeout: int = int(os.environ.get("SESSION_TIMEOUT_SECONDS", "180"))
