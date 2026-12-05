"""Pick the passages most relevant to the question from the retrieved text.

Steps: split documents into overlapping chunks, score them by keywords (BM25) and
by meaning (embeddings), merge both rankings, then re-rank the best candidates with
a cross-encoder. The index lives in memory for one question only.
"""
import math
import re
from collections import Counter
from functools import lru_cache

from src.state import RetrievedDoc

CHUNK_WORDS = 180
OVERLAP_WORDS = 30
CANDIDATES = 20  # chunks sent to the cross-encoder
TOP_CHUNKS = 8
MAX_PER_DOC = 3

EMBED_MODEL = "BAAI/bge-small-en-v1.5"
RERANK_MODEL = "Xenova/ms-marco-MiniLM-L-6-v2"
MODEL_DIR = ".models"  # downloaded once, on first use


def chunk_text(text: str, size: int = CHUNK_WORDS, overlap: int = OVERLAP_WORDS) -> list[str]:
    words = text.split()
    step = size - overlap
    return [" ".join(words[i:i + size]) for i in range(0, max(len(words) - overlap, 1), step)
            if words]


def _tokens(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


def bm25_scores(query: str, texts: list[str], k1: float = 1.5, b: float = 0.75) -> list[float]:
    docs = [Counter(_tokens(t)) for t in texts]
    lengths = [sum(d.values()) for d in docs]
    average = sum(lengths) / len(lengths) if lengths else 0
    scores = [0.0] * len(docs)
    for term in set(_tokens(query)):
        containing = sum(term in d for d in docs)
        if not containing:
            continue
        idf = math.log(1 + (len(docs) - containing + 0.5) / (containing + 0.5))
        for i, doc in enumerate(docs):
            tf = doc[term]
            if tf:
                scores[i] += idf * tf * (k1 + 1) / (
                    tf + k1 * (1 - b + b * lengths[i] / average))
    return scores


@lru_cache(maxsize=1)
def _embedder():
    from fastembed import TextEmbedding
    return TextEmbedding(EMBED_MODEL, cache_dir=MODEL_DIR)


@lru_cache(maxsize=1)
def _reranker():
    from fastembed.rerank.cross_encoder import TextCrossEncoder
    return TextCrossEncoder(RERANK_MODEL, cache_dir=MODEL_DIR)


def embedding_scores(query: str, texts: list[str]) -> list[float]:
    """Cosine similarity between the question and each chunk."""
    model = _embedder()
    q = next(iter(model.query_embed(query)))
    norm = float((q @ q) ** 0.5)
    return [float(q @ v) / (norm * float((v @ v) ** 0.5) or 1.0)
            for v in model.passage_embed(texts)]


def rerank_scores(query: str, texts: list[str]) -> list[float]:
    return [float(s) for s in _reranker().rerank(query, texts)]


def _order(scores: list[float]) -> list[int]:
    return sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)


def fuse(*rankings: list[int], k: int = 60) -> list[int]:
    """Reciprocal rank fusion: items placed high in any ranking come first."""
    total: dict[int, float] = {}
    for ranking in rankings:
        for position, item in enumerate(ranking):
            total[item] = total.get(item, 0.0) + 1 / (k + position + 1)
    return sorted(total, key=total.get, reverse=True)


def select_passages(query: str, docs: list[RetrievedDoc]) -> tuple[list[RetrievedDoc], str]:
    """Return documents cut down to their best passages, best document first.

    One entry per document, so a citation number still points to one source.
    The second value describes what was done, for the trace.
    """
    chunks = [(d, text) for d, doc in enumerate(docs)
              for text in chunk_text(f"{doc.get('title', '')}. {doc.get('content', '')}")]
    if not chunks:
        return docs, "nothing to rank"
    texts = [text for _, text in chunks]
    keyword = bm25_scores(query, texts)
    rankings = [[i for i in _order(keyword) if keyword[i] > 0]]
    method = "keywords"
    try:
        rankings.append(_order(embedding_scores(query, texts)))
        method = "keywords + embeddings"
    except Exception as exc:  # model download or runtime problems
        method += f" only (embeddings failed: {type(exc).__name__})"

    candidates = fuse(*rankings)[:CANDIDATES] or list(range(len(texts)))[:CANDIDATES]
    try:
        scores = rerank_scores(query, [texts[i] for i in candidates])
        candidates = [candidates[i] for i in _order(scores)]
        method += " + re-ranking"
    except Exception as exc:
        method += f" (re-ranking failed: {type(exc).__name__})"

    picked: dict[int, list[str]] = {}
    count = 0
    for i in candidates:
        doc_index, text = chunks[i]
        passages = picked.setdefault(doc_index, [])
        if len(passages) < MAX_PER_DOC:
            passages.append(text)
            count += 1
        if count == TOP_CHUNKS:
            break
    selected = [{**docs[d], "content": " ... ".join(p)} for d, p in picked.items() if p]
    return selected, (f"{count} of {len(chunks)} chunks from {len(selected)} of "
                      f"{len(docs)} docs, {method}")
