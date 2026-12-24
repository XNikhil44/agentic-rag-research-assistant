import ReactMarkdown from "react-markdown";
import { Icon } from "./Icons";
import type { Result } from "./api";
import Pipeline, { type Statuses } from "./Pipeline";

export interface ReportData {
  query: string;
  context: string;
  result: Omit<Result, "all_docs"> & { documentCount: number };
  trace: string[];
  statuses: Statuses;
}

function safe(url: string) {
  return /^https?:\/\//i.test(url) ? url : undefined;
}

function download({ query, result }: ReportData) {
  const sources = (result.citations ?? []).map(c => `[${c.number}] ${c.title} — ${safe(c.url) ?? c.source}`);
  const note = result.is_complete ? "" : "\nReview needed. " + (result.critique ?? "");
  const content = ["# " + query, result.final_answer, note, "## Sources", ...sources].join("\n\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type: "text/markdown" }));
  link.download = "research.md";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function Trace({ lines }: { lines: string[] }) {
  return lines.length ? <details>
    <summary>Activity log ({lines.length})</summary>
    {lines.map((line, i) => <code key={i}>{line}</code>)}
  </details> : null;
}

export default function Report({ data }: { data: ReportData }) {
  const { result, trace, statuses } = data;
  const citations = result.citations ?? [];
  const answer = (result.final_answer || "No answer returned.").replace(/\[(\d+)\](?!\()/g,
    (label, n) => citations.some(c => c.number === Number(n)) ? `[\\[${n}\\]](#src-${n})` : label);
  return <>
    <section className="panel">
      <div className="row stats">
        <span>{result.documentCount} documents · {citations.length} cited · {result.iteration} round{result.iteration !== 1 && "s"}</span>
        <button onClick={() => download(data)} aria-label="Download Markdown"><Icon name="download" /> <span>Save</span></button>
      </div>
      {!result.is_complete && <p className="notice">Review needed. {result.critique || "Some details may be incomplete."}</p>}
      <article><ReactMarkdown disallowedElements={["img"]}>{answer}</ReactMarkdown></article>
    </section>
    {citations.length > 0 && <section aria-label="Sources">
      <h2>Sources</h2>
      {citations.map(c => <a className="panel source" id={`src-${c.number}`} key={c.number}
        href={safe(c.url)} target="_blank" rel="noreferrer">
        <small>[{c.number}] {c.source}</small><strong>{c.title} {safe(c.url) && <Icon name="upRight" size={15} />}</strong>
        <p>{c.snippet}</p>
      </a>)}
    </section>}
    <details className="panel"><summary>Research process</summary>
      <Pipeline statuses={statuses} trace={trace} /><Trace lines={trace} />
    </details>
  </>;
}
