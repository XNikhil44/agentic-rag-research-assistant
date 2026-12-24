import { useState } from "react";
import { Icon, type Glyph } from "./Icons";

export type Status = "idle" | "running" | "done" | "skipped" | "failed";
export type Statuses = Record<string, Status>;
export const sources = ["arxiv", "web", "wiki"];

const nodes: Record<string, [string, Glyph, string]> = {
  router: ["Router", "route", "Chooses sources and turns your question into a search query."],
  arxiv: ["arXiv", "paper", "Searches academic papers and reads their abstracts."],
  web: ["Web", "globe", "Finds recent reporting and other public web pages."],
  wiki: ["Wikipedia", "book", "Retrieves encyclopedia articles for background."],
  ranker: ["Ranker", "rank", "Selects the most relevant passages from retrieved documents."],
  synthesis: ["Synthesis", "edit", "Writes an answer with numbered references to the evidence."],
  reflection: ["Review", "check", "Checks citations and coverage. Gaps can trigger another search round."],
};

const stages = [["router"], sources, ["ranker"], ["synthesis"], ["reflection"]];
const messages = ["Choosing sources", "Searching sources", "Ranking passages", "Writing answer", "Reviewing evidence"];

export function activeStage(statuses: Statuses) {
  const index = stages.findIndex(group => group.some(id => statuses[id] === "running"));
  return { message: messages[index] ?? "Finishing research", phase: index < 0 ? 1 : .1 + .2 * index };
}

export function advance(previous: Statuses, node: string, line: string, again?: boolean) {
  const next: Statuses = { ...previous };
  next[node] = /skipped/i.test(line) ? "skipped" : /failed/i.test(line) ? "failed" : "done";
  if (node === "router" || (node === "reflection" && again)) {
    sources.forEach(id => next[id] = "running");
    next.ranker = next.synthesis = next.reflection = "idle";
  }
  if (sources.includes(node) && sources.every(id => next[id] !== "running")) next.ranker = "running";
  if (node === "ranker") next.synthesis = "running";
  if (node === "synthesis") next.reflection = "running";
  return next;
}

export default function Pipeline({ statuses = {}, trace = [] }: { statuses?: Statuses; trace?: string[] }) {
  const [selection, select] = useState<string | null>(null);
  const focus = selection ?? Object.keys(nodes).find(id => statuses[id] === "running") ?? "router";
  const [name, , description] = nodes[focus];
  const filter = focus === "wiki" ? "wikipedia" : focus;
  return <>
    <div className="pipeline">
      {stages.map(group => <div key={group[0]} className="stage">
        {group.map(id => {
          const [label, icon] = nodes[id];
          const state = statuses[id] ?? "idle";
          return <button key={id} className={state} aria-pressed={id === focus}
            aria-label={label + ", " + state} onClick={() => select(selection === id ? null : id)}>
            <span><Icon name={state === "done" ? "check" : icon} /></span>{label}
          </button>;
        })}
      </div>)}
    </div>
    <div className="node-detail">
      <strong>{name}</strong>{statuses[focus] && " · " + statuses[focus]}<p>{description}</p>
      {trace.filter(line => line.toLowerCase().startsWith(filter))
        .map((line, i) => <code key={i}>{line}</code>)}
    </div>
  </>;
}
