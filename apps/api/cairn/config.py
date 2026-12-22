"""Runtime settings, read from environment variables."""

import os
from dataclasses import dataclass, field
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]


def _env(name: str, default: str = "") -> str:
    return os.environ.get(name, default).strip()


@dataclass(frozen=True)
class Settings:
    data_dir: Path = field(default_factory=lambda: Path(_env("DATA_DIR", str(REPO_ROOT / "data"))))
    packs_dir: Path = field(
        default_factory=lambda: Path(_env("PACKS_DIR", str(REPO_ROOT / "packs")))
    )
    eval_dir: Path = field(default_factory=lambda: Path(_env("EVAL_DIR", str(REPO_ROOT / "eval"))))
    reviewer_passcode: str = field(default_factory=lambda: _env("REVIEWER_PASSCODE"))
    cors_origins: tuple[str, ...] = field(
        default_factory=lambda: tuple(
            o for o in _env("CORS_ORIGINS", "http://localhost:5173").split(",") if o
        )
    )
    asr_provider: str = field(default_factory=lambda: _env("ASR_PROVIDER", "mock"))
    whisper_model: str = field(default_factory=lambda: _env("WHISPER_MODEL", "small"))
    whisper_model_hi: str = field(default_factory=lambda: _env("WHISPER_MODEL_HI"))
    sarvam_api_key: str = field(default_factory=lambda: _env("SARVAM_API_KEY"))
    llm_base_url: str = field(default_factory=lambda: _env("LLM_BASE_URL"))
    llm_model: str = field(default_factory=lambda: _env("LLM_MODEL"))
    llm_api_key: str = field(default_factory=lambda: _env("LLM_API_KEY"))
    blur_threshold: float = field(default_factory=lambda: float(_env("BLUR_THRESHOLD", "60")))

    seed_demo: bool = field(default_factory=lambda: _env("SEED_DEMO").lower() == "true")

    @property
    def llm_enabled(self) -> bool:
        return bool(self.llm_base_url and self.llm_model)
