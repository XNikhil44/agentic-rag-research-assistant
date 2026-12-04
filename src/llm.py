"""LLM factory: Groq first, Gemini as backup. Both expose OpenAI-compatible APIs."""
from langchain_core.runnables import Runnable
from langchain_openai import ChatOpenAI

from config import config

GROQ_BASE_URL = "https://api.groq.com/openai/v1"
GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"


def get_llm(temperature: float = 0.2) -> Runnable:
    """Return a chat model that falls back to the next provider if a call fails."""
    providers = [
        (config.groq_api_key, config.groq_model, GROQ_BASE_URL),
        (config.gemini_api_key, config.gemini_model, GEMINI_BASE_URL),
    ]
    models = [
        ChatOpenAI(
            model=model, api_key=key, base_url=url,
            temperature=temperature, timeout=30, max_retries=1,
        )
        for key, model, url in providers
        if key
    ]
    if not models:
        raise RuntimeError(" ".join(config.validate()))
    primary, *backups = models
    return primary.with_fallbacks(backups) if backups else primary


def get_fast_llm() -> Runnable:
    """Low-randomness model for classification tasks such as routing."""
    return get_llm(temperature=0.0)
