"""Data shared between agents in the workflow."""
from operator import add
from typing import Annotated, Literal, TypedDict


class RetrievedDoc(TypedDict, total=False):
    source: str
    title: str
    url: str
    content: str
    published: str


class Citation(TypedDict):
    number: int  # matches the [N] marker in the answer
    source: str
    title: str
    url: str
    snippet: str


class WorkflowState(TypedDict, total=False):
    # Input
    query: str  # original question, never overwritten
    user_context: str

    # Router
    query_type: Literal["factual", "research", "howto", "comparative"]
    needs_arxiv: bool
    needs_web: bool
    needs_wiki: bool
    search_query: str  # keyword form of the question

    # Retrieval
    arxiv_docs: list[RetrievedDoc]
    web_docs: list[RetrievedDoc]
    wiki_docs: list[RetrievedDoc]
    all_docs: list[RetrievedDoc]

    # Synthesis
    draft_answer: str
    citations: list[Citation]

    # Reflection
    is_complete: bool
    critique: str
    missing_info: list[str]
    iteration: int
    refined_query: str  # search query for the next loop

    # Final
    final_answer: str

    # Appended to by every node
    trace: Annotated[list[str], add]
