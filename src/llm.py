"""LLM factory for any OpenAI-compatible provider (OpenAI, Groq, Ollama)."""
from langchain_openai import ChatOpenAI

from config import config


def get_llm(temperature: float = 0.2, **kwargs) -> ChatOpenAI:
    return ChatOpenAI(
        model=config.openai_model,
        api_key=config.openai_api_key,
        base_url=config.openai_base_url,
        temperature=temperature,
        **kwargs,
    )


def get_fast_llm() -> ChatOpenAI:
    """Low-randomness model for classification tasks such as routing."""
    return get_llm(temperature=0.0)
