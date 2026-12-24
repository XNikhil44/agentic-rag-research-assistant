import { FormEvent, lazy, Suspense, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import OpticalScene from "./components/OpticalScene";
import { scenes } from "./components/optics";
import { research } from "./api";
import Pipeline, { activeStage, advance, type Statuses } from "./Pipeline";
import { Icon, Mark, type Glyph } from "./Icons";
import Report, { Trace, type ReportData } from "./Report";

const Planet = lazy(() => import("./components/PlanetBackground"));
const samples: [Glyph, string, string][] = [
  ["layers", "How does RAG work?", "How does retrieval-augmented generation work?"],
  ["dna", "AI in healthcare", "What are recent advances in federated learning for healthcare?"],
  ["compare", "Compare AI agents", "Compare LangGraph, CrewAI and AutoGen for building AI agents."],
];
const modals = {
  history: "Research history", about: "How it works", sources: "Automatic sources", context: "Research context",
};

export default function App() {
  const [modal, setModal] = useState<keyof typeof modals | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const [query, setQuery] = useState("");
  const [context, setContext] = useState("");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [statuses, setStatuses] = useState<Statuses>({});
  const [trace, setTrace] = useState<string[]>([]);
  const [round, setRound] = useState(1);
  const [report, setReport] = useState<ReportData | null>(null);
  const [history, setHistory] = useState<ReportData[]>([]);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  const reduced = useReducedMotion();
  const [canAnimate, setCanAnimate] = useState(true);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [scene, setScene] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [paused, setPaused] = useState(!!reduced);
  const stage = activeStage(statuses);
  const home = !busy && !report;

  function stepScene(direction: number) {
    setScene(i => (i + direction + scenes.length) % scenes.length);
  }

  useEffect(() => {
    if (!expanded) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
      if (event.key === "ArrowLeft") stepScene(-1);
      if (event.key === "ArrowRight") stepScene(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);
  useEffect(() => setPaused(!!reduced), [reduced]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  useEffect(() => () => controller.current?.abort(), []);

  function reset(edit = false) {
    if (busy) return;
    setReport(null);
    setError("");
    if (!edit) { setQuery(""); setContext(""); }
    window.scrollTo(0, 0);
    if (edit) requestAnimationFrame(() => input.current?.focus());
  }

  async function run(question: string) {
    const text = question.trim();
    if (controller.current) return;
    if (!text) { input.current?.focus(); setError("Enter a research question first."); return; }
    const request = new AbortController();
    controller.current = request;
    setQuery(text);
    setBusy(true);
    setReport(null);
    setError("");
    setTrace([]);
    setRound(1);
    window.scrollTo(0, 0);
    let steps: Statuses = { router: "running" };
    let lines: string[] = [];
    let received = false;
    setStatuses(steps);
    try {
      await research(text, event => {
        if (request.signal.aborted || received) return;
        if (event.type === "error") throw new Error(event.message);
        if (event.type === "result") {
          received = true;
          const result = { ...event, all_docs: null, documentCount: event.all_docs?.length ?? 0 };
          const entry = { result, query: text, context, trace: lines, statuses: steps };
          setReport(entry);
          setHistory(previous => [entry, ...previous].slice(0, 10));
          return;
        }
        lines = [...lines, ...event.trace];
        steps = advance(steps, event.node, event.trace.join(" "), event.again);
        setStatuses(steps);
        setTrace(lines);
        if (event.node === "reflection" && event.again) setRound(r => r + 1);
      }, request.signal, context);
      if (!received) throw new Error("The connection closed before an answer arrived.");
    } catch (e) {
      if (!request.signal.aborted && !received) {
        const message = e instanceof Error && !(e instanceof SyntaxError) ? e.message : "Unexpected server response.";
        setError("Research failed. " + message);
      }
    } finally {
      controller.current = null;
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(query);
  }

  return <div className={`app ${expanded ? "expanded" : ""} ${home ? "home" : "working"} ${paused ? "paused" : ""}`}
    onTouchStart={e => {
      const point = e.touches[0];
      touch.current = expanded && e.touches.length === 1 ? { x: point.clientX, y: point.clientY } : null;
    }}
    onTouchEnd={e => {
      const start = touch.current;
      touch.current = null;
      if (!expanded || !start) return;
      const point = e.changedTouches[0];
      const dx = point.clientX - start.x;
      if (Math.abs(dx) > Math.max(45, Math.abs(point.clientY - start.y) * 1.5)) stepScene(dx < 0 ? 1 : -1);
    }}>
    <div className="space" aria-hidden>
      <Suspense fallback={null}><Planet onSupport={setCanAnimate} paused={paused || !!report} progress={busy ? stage.phase : null} /></Suspense>
      {home && <><i className="meteor" /><i className="meteor second" /></>}
    </div>
    {home && <OpticalScene index={scene} paused={paused || !!modal} />}
    <header className="row bar">
      <button className="brand" disabled={busy} onClick={() => home ? input.current?.focus() : reset()}><Mark />Agentic RAG</button>
      <nav>
        {report && <button onClick={() => reset()} aria-label="New research"><Icon name="plus" /><span>New research</span></button>}
        <button disabled={busy} aria-label="History" onClick={() => setModal("history")}><Icon name="history" /><span>History</span></button>
        <a href="https://github.com/XNikhil44/agentic-rag-research-assistant" target="_blank" rel="noreferrer" aria-label="View project on GitHub">
          <Icon name="github" size={21} />
        </a>
      </nav>
    </header>

    {home ? <main className="landing">
      <div className="eyebrow"><i />Multi-agent research<i /></div>
      <h1>What will you <em>explore?</em></h1>
      <p>Get cited answers from arXiv, Wikipedia, and the web.</p>
      <form onSubmit={submit}>
        <textarea ref={input} value={query} maxLength={500} placeholder="Ask a research question…"
          aria-label="Research question" rows={2}
          onChange={e => { setQuery(e.target.value); setError(""); }}
          onKeyDown={e => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
          }} />
        <div className="row tools">
          <button type="button" className="auto" onClick={() => setModal("sources")}>
            <Icon name="globe" />Auto sources<Icon name="down" size={14} />
          </button>
          <button type="button" aria-label={context ? "Edit context" : "Add context"} className={context ? "has-context" : ""} onClick={() => { setDraft(context); setModal("context"); }}>
            <Icon name={context ? "check" : "plus"} /><span>{context ? "Context added" : "Add context"}</span>
            <b>Context</b>
          </button>
          <button className="primary" type="submit">Research<Icon name="upRight" size={19} /></button>
        </div>
      </form>
      {error && <div role="alert" className="notice">{error}<button onClick={() => setError("")} aria-label="Dismiss"><Icon name="cross" /></button></div>}
      <div className="suggestions">
        {samples.map(([icon, label, question]) =>
          <button key={label} title={question} onClick={() => void run(question)}><Icon name={icon} size={16} />{label}</button>)}
      </div>
    </main> : <main className="workspace">
      <div className="row">
        <h1>{query}</h1>
        {busy ? <button className="pill" onClick={() => controller.current?.abort()}><Icon name="stop" size={14} />Stop</button>
          : <button className="pill" onClick={() => reset(true)}><Icon name="edit" size={15} />Edit</button>}
      </div>
      {context && <p>{context}</p>}
      {busy && <section className="panel">
        <div className="row"><h2 role="status">{stage.message}…</h2><small>Round {round}</small></div>
        <Pipeline statuses={statuses} trace={trace} />
        {trace.length > 0 && <p className="latest">{trace.at(-1)}</p>}
        <Trace lines={trace} />
      </section>}
      {report && <Report data={report} />}
    </main>}

    <footer className="row bar">
      {!report && (home || canAnimate) && <button onClick={() => setPaused(value => !value)}>
        <span className="circle"><Icon name={paused ? "play" : "pause"} size={14} /></span>{paused ? "Play" : "Pause"} motion
      </button>}
      {home && <div className="scene-picker" role="group" aria-label="Optical illusions">
        <button aria-label="Previous scene" onClick={() => stepScene(-1)}><Icon name="down" size={16} /></button>
        <span aria-live="polite" className={expanded ? "" : "scene-label"}>{scenes[scene].name}</span>
        {!expanded && <button onClick={() => setExpanded(true)}><Icon name="expand" size={16} />View scene</button>}
        <button aria-label="Next scene" onClick={() => stepScene(1)}><Icon name="down" size={16} /></button>
      </div>}
      {expanded && <button onClick={() => setExpanded(false)}><Icon name="cross" />Back to research</button>}
      <button onClick={() => setModal("about")}><Icon name="route" size={17} />How it works</button>
    </footer>

    <dialog ref={dialog} aria-labelledby="dialog-title" onCancel={() => setModal(null)}
      onClick={e => { if (e.target === dialog.current) setModal(null); }} className={modal ?? ""}>
      <div className="dialog-body">
        <div className="row">
          <h2 id="dialog-title">{modal && modals[modal]}</h2>
          <button aria-label="Close" onClick={() => setModal(null)}><Icon name="cross" size={21} /></button>
        </div>
        {modal === "context" && <form onSubmit={e => { e.preventDefault(); setContext(draft.trim()); setModal(null); }}>
          <label htmlFor="audience">Add an audience, research area, or level of detail.</label>
          <input id="audience" value={draft} maxLength={100} placeholder="Explain for a third-year CS student" onChange={e => setDraft(e.target.value)} />
          <div className="row"><button type="button" onClick={() => setDraft("")}>Clear</button>
            <small>{draft.length}/100</small><button className="primary">Apply</button></div>
        </form>}
        {modal === "about" && <>
          <p>Select an agent to see its role. The search agents can work in parallel.</p><Pipeline />
        </>}
        {modal === "sources" && <>
          <p>The router picks relevant sources for each question. It can search several at once.</p>
          <div className="option"><Icon name="paper" />arXiv <span>Research papers</span></div>
          <div className="option"><Icon name="book" />Wikipedia <span>Background</span></div>
          <div className="option"><Icon name="globe" />Web <span>Recent information</span></div>
        </>}
        {modal === "history" && <>
          <p>{history.length ? "Up to 10 results, kept until you reload this tab." : "Completed research will appear here until you reload this tab."}</p>
          {history.map((entry, i) => <button key={i} className="option" onClick={() => {
            setReport(entry); setQuery(entry.query); setContext(entry.context); setModal(null); window.scrollTo(0, 0);
          }}>{entry.query}<Icon name="right" /></button>)}
          {!!history.length && <button className="clear" onClick={() => setHistory([])}>Clear history</button>}
        </>}
      </div>
    </dialog>
  </div>;
}
