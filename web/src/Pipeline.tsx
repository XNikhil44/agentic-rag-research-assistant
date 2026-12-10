import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useState } from "react";

export type Status = "idle" | "running" | "done" | "skipped" | "failed";
export type Statuses = Record<string, Status>;

const NODES = [
  { id: "router", label: "Router", icon: "🧭", x: 80, y: 160, color: "#00f0ff",
    about: "Classifies the question, picks sources and writes search keywords.", trace: "Router" },
  { id: "arxiv", label: "arXiv", icon: "📄", x: 265, y: 55, color: "#ff3df2",
    about: "Fetches research paper abstracts.", trace: "Arxiv" },
  { id: "web", label: "Web", icon: "🌐", x: 265, y: 160, color: "#39ff88",
    about: "Searches the web for recent information.", trace: "Web" },
  { id: "wiki", label: "Wikipedia", icon: "📚", x: 265, y: 265, color: "#ffd23f",
    about: "Reads article introductions for background.", trace: "Wikipedia" },
  { id: "ranker", label: "Ranker", icon: "🎯", x: 450, y: 160, color: "#4d8bff",
    about: "Splits documents into passages and keeps the most relevant ones.", trace: "Ranker" },
  { id: "synthesis", label: "Synthesis", icon: "✍️", x: 600, y: 160, color: "#9d6bff",
    about: "Writes the answer with numbered citations.", trace: "Synthesis" },
  { id: "reflection", label: "Reflection", icon: "🔍", x: 735, y: 160, color: "#ff7a45",
    about: "Reviews the draft and asks for another round if needed.", trace: "Reflection" },
];

const EDGES: [string, string][] = [
  ["router", "arxiv"], ["router", "web"], ["router", "wiki"],
  ["arxiv", "ranker"], ["web", "ranker"], ["wiki", "ranker"],
  ["ranker", "synthesis"], ["synthesis", "reflection"],
];

const node = (id: string) => NODES.find((n) => n.id === id)!;

function curve(from: string, to: string): string {
  const a = node(from);
  const b = node(to);
  const middle = (a.x + b.x) / 2;
  return `M ${a.x} ${a.y} C ${middle} ${a.y}, ${middle} ${b.y}, ${b.x} ${b.y}`;
}

/** Glowing dots that travel along a connection. */
function Particles({ d, color, fast }: { d: string; color: string; fast: boolean }) {
  const duration = fast ? 1.1 : 3.2;
  return (
    <>
      {[0, 1, 2].slice(0, fast ? 3 : 1).map((i) => (
        <circle key={i} r={fast ? 4 : 2.5} fill={color} className="particle" style={{ color }}>
          <animateMotion path={d} dur={`${duration}s`} begin={`${(i * duration) / 3}s`}
            repeatCount="indefinite" />
        </circle>
      ))}
    </>
  );
}

export default function Pipeline({ statuses, round, trace }: {
  statuses: Statuses; round: number; trace: string[];
}) {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const focus = hovered ?? selected;
  const info = focus ? node(focus) : null;
  const lines = info ? trace.filter((t) => t.startsWith(info.trace)) : [];

  return (
    <div className="pipeline glass">
      <svg viewBox="0 0 800 340" aria-label="Agent pipeline. Select an agent for details.">
        {EDGES.map(([from, to], i) => {
          const d = curve(from, to);
          const color = node(to).color;
          const skipped = statuses[from] === "skipped" || statuses[to] === "skipped";
          const active = statuses[to] === "running" && !skipped;
          const done = statuses[from] === "done" && statuses[to] === "done";
          const related = focus === from || focus === to;
          return (
            <g key={from + to} className={focus && !related ? "dim" : ""}>
              <path d={d} className="edge draw" pathLength={1}
                style={{ animationDelay: `${0.2 + i * 0.07}s` }} />
              <path d={d} pathLength={1} style={{ stroke: color, color }}
                className={`edge glow ${active || done || related ? "on" : ""}`} />
              {!reduced && !skipped && <Particles d={d} color={color} fast={active || related} />}
            </g>
          );
        })}

        {round > 1 && (
          <path d="M 735 128 C 650 10, 400 -4, 265 28" className="edge loop" />
        )}

        {NODES.map((n, i) => {
          const status = statuses[n.id] ?? "idle";
          const toggle = () => setSelected((s) => (s === n.id ? null : n.id));
          return (
            <g key={n.id} transform={`translate(${n.x} ${n.y})`}
              className={`node ${status} ${focus && focus !== n.id ? "dim" : ""}`}
              style={{ color: n.color }}
              role="button" tabIndex={0} aria-label={`${n.label}: ${status}`}
              aria-pressed={selected === n.id}
              onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(n.id)}
              onPointerLeave={() => setHovered(null)}
              onClick={toggle}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
              }}>
              <motion.g initial={{ opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }}
                whileHover={{ scale: 1.18 }} whileTap={{ scale: 0.92 }}
                transition={{ type: "spring", stiffness: 260, damping: 16, delay: i * 0.05 }}>
                <circle r={44} className="hit" />
                {status === "running" && !reduced && [0, 0.6].map((delay) => (
                  <motion.circle key={delay} className="ripple"
                    initial={{ r: 32, opacity: 0.9 }} animate={{ r: 62, opacity: 0 }}
                    transition={{ duration: 1.2, delay, repeat: Infinity, ease: "easeOut" }} />
                ))}
                <circle r={40} className={`orbit ${status === "running" ? "fast" : ""}`} />
                <motion.circle r={32} className="core"
                  animate={status === "done" && !reduced ? { r: [32, 40, 32] } : { r: 32 }}
                  transition={{ duration: 0.5 }} />
                <text y={8} className="icon">{n.icon}</text>
              </motion.g>
              <text y={60} className="label">{n.label}</text>
            </g>
          );
        })}
      </svg>

      <AnimatePresence>
        {round > 1 && (
          <motion.span className="badge" initial={{ scale: 0 }} animate={{ scale: 1 }}
            exit={{ scale: 0 }}>
            🔁 Round {round}
          </motion.span>
        )}
      </AnimatePresence>

      <div className="info">
        <AnimatePresence mode="wait">
          <motion.div key={focus ?? "none"} initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}>
            {info ? (
              <>
                <b style={{ color: info.color }}>{info.label}</b> · {statuses[info.id] ?? "idle"}
                <div>{info.about}</div>
                {lines.map((line, i) => <code key={i}>{line}</code>)}
              </>
            ) : (
              "Hover or tap an agent to see what it does."
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
