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
    # Groq is the primary LLM provider, Gemini is the backup.
    groq_api_key: str = field(default_factory=lambda: _env("GROQ_API_KEY"))
    groq_model: str = field(default_factory=lambda: _env("GROQ_MODEL", "openai/gpt-oss-120b"))
    gemini_api_key: str = field(default_factory=lambda: _env("GEMINI_API_KEY"))
    gemini_model: str = field(default_factory=lambda: _env("GEMINI_MODEL", "gemini-flash-latest"))
    max_arxiv_papers: int = field(default_factory=lambda: _env_int("MAX_ARXIV_PAPERS", 5))
    max_web_results: int = field(default_factory=lambda: _env_int("MAX_WEB_RESULTS", 5))
    max_wiki_results: int = field(default_factory=lambda: _env_int("MAX_WIKI_RESULTS", 2))
    max_iterations: int = field(default_factory=lambda: _env_int("MAX_ITERATIONS", 2))
    # Select the most relevant passages before writing the answer.
    use_ranking: bool = field(
        default_factory=lambda: _env("USE_RANKING", "true").lower() != "false"
    )
    log_level: str = field(default_factory=lambda: _env("LOG_LEVEL", "INFO").upper())

    def validate(self) -> list[str]:
        """Return human-readable problems. An empty list means the config is usable."""
        issues = []
        if not (self.groq_api_key or self.gemini_api_key):
            issues.append("Set GROQ_API_KEY or GEMINI_API_KEY in .env (see .env.example).")
        if self.max_iterations < 1:
            issues.append("MAX_ITERATIONS must be at least 1.")
        return issues


config = Config()
