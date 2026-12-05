"""LangGraph workflow connecting all agents."""
from langgraph.graph import END, START, StateGraph

from config import config
from src.agents import (arxiv_search_node, ranker_node, reflection_node, router_node,
                        synthesis_node, web_search_node, wiki_search_node)
from src.state import WorkflowState

RETRIEVERS = ["arxiv", "web", "wiki"]


def after_reflection(state: WorkflowState):
    """Search all selected sources again, or finish."""
    retry = (
        not state.get("is_complete", True)
        and state.get("refined_query")
        and state.get("iteration", 0) < config.max_iterations
    )
    return RETRIEVERS if retry else END


def build_graph():
    graph = StateGraph(WorkflowState)
    graph.add_node("router", router_node)
    graph.add_node("arxiv", arxiv_search_node)
    graph.add_node("web", web_search_node)
    graph.add_node("wiki", wiki_search_node)
    graph.add_node("ranker", ranker_node)
    graph.add_node("synthesis", synthesis_node)
    graph.add_node("reflection", reflection_node)

    graph.add_edge(START, "router")
    for name in RETRIEVERS:
        graph.add_edge("router", name)  # fan out: sources run in parallel
    graph.add_edge(RETRIEVERS, "ranker")  # fan in: wait for all of them
    graph.add_edge("ranker", "synthesis")
    graph.add_edge("synthesis", "reflection")
    graph.add_conditional_edges("reflection", after_reflection, [*RETRIEVERS, END])
    return graph.compile()


research_graph = build_graph()
