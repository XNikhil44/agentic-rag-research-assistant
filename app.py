"""Streamlit web UI. Run with: streamlit run app.py"""
import re

import streamlit as st

from config import config
from src.graph import research_graph

SAMPLES = [
    "What is retrieval augmented generation?",
    "Latest advances in federated learning for healthcare",
    "Compare LangGraph, CrewAI and AutoGen",
]


def research(query: str, context: str, log) -> dict:
    """Run the workflow, reporting each agent's progress as it happens."""
    state: dict = {}
    shown = 0
    inputs = {"query": query, "user_context": context}
    for state in research_graph.stream(inputs, stream_mode="values"):
        for line in state.get("trace", [])[shown:]:
            log.text(line)
        shown = len(state.get("trace", []))
    return state


def no_images(markdown: str) -> str:
    """Drop images so model output cannot make the browser load remote files."""
    return re.sub(r"!\[", "[", markdown)


def show_result(state: dict) -> None:
    citations = state.get("citations", [])
    col1, col2, col3 = st.columns(3)
    col1.metric("Documents", len(state.get("all_docs", [])))
    col2.metric("Cited", len(citations))
    col3.metric("Rounds", state.get("iteration", 0))

    st.markdown(no_images(state.get("final_answer", "")))
    if not state.get("is_complete", True) and state.get("critique"):
        st.warning(f"Reviewer note: {state['critique']}")

    if citations:
        st.subheader("Sources")
        for c in citations:
            with st.expander(f"[{c['number']}] {c['title']} ({c['source']})"):
                st.text(c["snippet"])
                if c["url"].startswith(("http://", "https://")):
                    st.link_button("Open source", c["url"])

    with st.expander("Agent trace"):
        st.text("\n".join(state.get("trace", [])))
    with st.expander("All retrieved documents"):
        for number, doc in enumerate(state.get("all_docs", []), start=1):
            st.text(f"[{number}] ({doc.get('source')}) {doc.get('title')}\n{doc.get('url')}")


def main() -> None:
    st.set_page_config(page_title="Agentic RAG Research Assistant", page_icon="🔎")
    st.title("Agentic RAG Research Assistant")
    st.caption("arXiv, web and Wikipedia search with cited answers and self-review")

    with st.sidebar:
        st.header("Sample questions")
        for sample in SAMPLES:
            st.button(sample, on_click=st.session_state.update, kwargs={"query": sample})
        st.header("Settings")
        st.text(f"Max rounds: {config.max_iterations}")

    problems = config.validate()
    if problems:
        st.error(" ".join(problems))
        st.stop()

    with st.form("ask"):
        query = st.text_input("Research question", key="query")
        context = st.text_input("Audience (optional)", placeholder="e.g. beginners")
        submitted = st.form_submit_button("Research", type="primary")

    if submitted:
        st.session_state.pop("result", None)
        if not query.strip():
            st.info("Type a question first.")
        else:
            try:
                with st.status("Agents are working...", expanded=True) as status:
                    st.session_state["result"] = research(query.strip(), context, st)
                    status.update(label="Done", state="complete", expanded=False)
            except Exception as exc:  # keep the page usable on unexpected failures
                st.error(f"Research failed: {type(exc).__name__}")

    if "result" in st.session_state:
        show_result(st.session_state["result"])


main()
