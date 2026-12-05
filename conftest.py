"""Shared test setup. This file also puts the project root on the import path."""
import pytest

from src import retrieval


@pytest.fixture(autouse=True)
def no_model_downloads(monkeypatch):
    """Tests never load the real embedding or re-ranking models."""
    monkeypatch.setattr(retrieval, "embedding_scores", lambda q, texts: [0.0] * len(texts))
    monkeypatch.setattr(retrieval, "rerank_scores",
                        lambda q, texts: retrieval.bm25_scores(q, texts))
