"""Helpers used by all agents."""
import json
import logging
import re
import sys

from config import config


def get_logger(name: str = "agentic_rag") -> logging.Logger:
    logger = logging.getLogger(name)
    if not logger.handlers:
        handler = logging.StreamHandler(sys.stderr)
        handler.setFormatter(logging.Formatter("%(asctime)s [%(levelname)s] %(name)s: %(message)s"))
        logger.addHandler(handler)
        logger.setLevel(getattr(logging, config.log_level, logging.INFO))
    return logger


def clean_text(text: str, max_chars: int = 3000) -> str:
    """Collapse whitespace and cap the length."""
    return " ".join((text or "").split())[:max_chars]


def truncate_for_prompt(docs: list[dict], max_total_chars: int = 12000) -> str:
    """Number documents as [1], [2], ... and stop before exceeding the budget."""
    blocks: list[str] = []
    used = 0
    for i, doc in enumerate(docs, start=1):
        block = (
            f"[{i}] ({doc.get('source', 'unknown')}) {doc.get('title', 'Untitled')}\n"
            f"{clean_text(doc.get('content', ''), 2000)}\n"
        )
        cost = len(block) + (1 if blocks else 0)
        if used + cost > max_total_chars:
            break
        blocks.append(block)
        used += cost
    return "\n".join(blocks)


def safe_json_parse(llm_output: str) -> dict:
    """Return the first JSON object in an LLM reply, or {} if there is none."""
    decoder = json.JSONDecoder()
    for match in re.finditer(r"\{", llm_output or ""):
        try:
            value, _ = decoder.raw_decode(llm_output, match.start())
        except json.JSONDecodeError:
            continue
        if isinstance(value, dict):
            return value
    return {}
