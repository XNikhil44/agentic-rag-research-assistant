import { AnimatePresence, motion } from "framer-motion";
import { FormEvent, lazy, Suspense, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { FluidType } from "@/components/ui/fluid-type";
import Tilt from "@/components/Tilt";
import { research, ResearchEvent, Result } from "./api";
import Pipeline, { Statuses } from "./Pipeline";

const SAMPLES = [
  "What is retrieval augmented generation?",
  "Latest advances in federated learning for healthcare",
  "Compare LangGraph, CrewAI and AutoGen",
];
const SOURCES = ["arxiv", "web", "wiki"];

const PlanetBackground = lazy(() => import("@/components/PlanetBackground"));

// FluidType needs WebGL2; without it a normal heading is shown.
const HAS_WEBGL2 = !!document.createElement("canvas").getContext("webgl2");

const rise = { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 } };

export default function App() {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [statuses, setStatuses] = useState<Statuses>({});
  const [trace, setTrace] = useState<string[]>([]);
  const [round, setRound] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);

  function handle(event: ResearchEvent) {
    if (event.type === "result") return setResult(event);
    if (event.type === "error") return setError(`Research failed: ${event.message}`);

    setTrace((old) => [...old, ...event.trace]);
    const line = event.trace.join(" ");
    const outcome = line.includes("skipped") ? "skipped" : line.includes("failed") ? "failed" : "done";
    setStatuses((old) => {
      const next: Statuses = { ...old, [event.node]: outcome };
      if (event.node === "router") SOURCES.forEach((s) => (next[s] = "running"));
      if (SOURCES.includes(event.node) && SOURCES.every((s) => next[s] !== "running")) {
        next.ranker = "running";
      }
      if (event.node === "ranker") next.synthesis = "running";
      if (event.node === "synthesis") next.reflection = "running";
      if (event.node === "reflection" && event.again) {
        SOURCES.forEach((s) => (next[s] = "running"));
        next.ranker = next.synthesis = next.reflection = "idle";
      }
      return next;
    });
    if (event.node === "reflection" && event.again) setRound((r) => r + 1);
  }

  async function run(question: string) {
    const text = question.trim();
    if (!text || busy) return;
    controller.current = new AbortController();
    setQuery(text);
    setBusy(true);
    setResult(null);
    setError("");
    setTrace([]);
    setRound(1);
    setStatuses({ router: "running" });
    try {
      await research(text, handle, controller.current.signal);
    } catch (e) {
      if (!controller.current.signal.aborted) {
        setError(e instanceof Error ? e.message : "Could not reach the server.");
      }
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void run(query);
  }

  const citations = result?.citations ?? [];
  // Turn [3] into a link that jumps to source card 3.
  const answer = (result?.final_answer ?? "").replace(/\[(\d+)\]/g, "[\\[$1\\]](#src-$1)");
  const started = Object.keys(statuses).length > 0;

  return (
    <>
      <div className="aurora" aria-hidden><i /><i /><i /><b /><b /></div>
      <Suspense fallback={null}>
        <PlanetBackground busy={busy} />
      </Suspense>
      <main>
        <motion.header {...rise}>
          {HAS_WEBGL2 ? (
            <div className="hero">
              <FluidType lines={["Agentic RAG"]} outline="rgba(255,255,255,0.6)" className="font-bold tracking-[-0.04em]" />
            </div>
          ) : (
            <h1>Agentic <span>RAG</span></h1>
          )}
          <p>Research assistant that searches, cites and reviews its own answer.</p>
        </motion.header>

        <motion.form {...rise} transition={{ delay: 0.1 }} onSubmit={submit} className="search glass">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask a research question…"
            aria-label="Research question"
            maxLength={500}
          />
          {busy ? (
            <button type="button" onClick={() => controller.current?.abort()}>Stop</button>
          ) : (
            <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>Research</motion.button>
          )}
        </motion.form>

        <div className="chips">
          {SAMPLES.map((s, i) => (
            <motion.button
              key={s}
              {...rise}
              transition={{ delay: 0.2 + i * 0.08 }}
              whileHover={{ y: -3 }}
              disabled={busy}
              onClick={() => void run(s)}
            >
              {s}
            </motion.button>
          ))}
        </div>

        <Tilt max={4}>
          <Pipeline statuses={statuses} round={round} trace={trace} />
        </Tilt>

        {started && (
          <div className="log" aria-live="polite">
            <AnimatePresence initial={false}>
              {trace.slice(-4).map((line, i) => (
                <motion.div
                  key={`${trace.length}-${i}`}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                >
                  › {line}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {error && <motion.div {...rise} className="error glass">{error}</motion.div>}

        {busy && (
          <div className="skeleton glass" aria-label="Working">
            <i /><i /><i />
          </div>
        )}

        {result && (
          <>
            <motion.div {...rise} className="stats">
              <div className="glass"><b>{result.all_docs?.length ?? 0}</b>documents</div>
              <div className="glass"><b>{citations.length}</b>cited</div>
              <div className="glass"><b>{result.iteration}</b>rounds</div>
            </motion.div>

            <motion.article {...rise} transition={{ delay: 0.15 }} className="answer glass">
              <ReactMarkdown disallowedElements={["img"]}>{answer}</ReactMarkdown>
              {!result.is_complete && result.critique && (
                <p className="note">Reviewer note: {result.critique}</p>
              )}
            </motion.article>

            <section className="sources">
              {citations.map((c, i) => (
                <Tilt key={c.number} max={14}>
                <motion.a
                  id={`src-${c.number}`}
                  className="glass"
                  href={/^https?:\/\//.test(c.url) ? c.url : undefined}
                  target="_blank"
                  rel="noreferrer"
                  initial={{ opacity: 0, rotateY: -70, y: 24 }}
                  animate={{ opacity: 1, rotateY: 0, y: 0 }}
                  transition={{ delay: 0.25 + i * 0.07 }}
                >
                  <small>[{c.number}] {c.source}</small>
                  <strong>{c.title}</strong>
                  <p>{c.snippet}</p>
                </motion.a>
                </Tilt>
              ))}
            </section>
          </>
        )}
      </main>
    </>
  );
}
