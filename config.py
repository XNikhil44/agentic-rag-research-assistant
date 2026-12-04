"""Typed configuration loaded from environment variables / .env."""
import os
from dataclasses import dataclass, field

from dotenv import load_dotenv

load_dotenv()


def _env(name: str, default: str = "") -> str:
    return os.getenv(name, default).strip()


def _env_int(name: str, default: int) -> int:
    raw = _env(name)
    return int(raw) if raw else default


@dataclass
class Config:
    openai_api_key: str = field(default_factory=lambda: _env("OPENAI_API_KEY"))
    openai_base_url: str = field(
        default_factory=lambda: _env("OPENAI_BASE_URL", "https://api.groq.com/openai/v1")
    )
    openai_model: str = field(
        default_factory=lambda: _env("OPENAI_MODEL", "llama-3.3-70b-versatile")
    )
    max_arxiv_papers: int = field(default_factory=lambda: _env_int("MAX_ARXIV_PAPERS", 5))
    max_web_results: int = field(default_factory=lambda: _env_int("MAX_WEB_RESULTS", 5))
    max_wiki_results: int = field(default_factory=lambda: _env_int("MAX_WIKI_RESULTS", 2))
    max_iterations: int = field(default_factory=lambda: _env_int("MAX_ITERATIONS", 2))
    log_level: str = field(default_factory=lambda: _env("LOG_LEVEL", "INFO").upper())

    def validate(self) -> list[str]:
        """Return human-readable problems. An empty list means the config is usable."""
        issues = []
        if not self.openai_api_key or self.openai_api_key == "your-key-here":
            issues.append("OPENAI_API_KEY is not set. Copy .env.example to .env and add it.")
        if self.max_iterations < 1:
            issues.append("MAX_ITERATIONS must be at least 1.")
        return issues


config = Config()
