import { motion } from "framer-motion";

export type Status = "idle" | "running" | "done" | "skipped" | "failed";
export type Statuses = Record<string, Status>;

const NODES = [
  { id: "router", label: "Router", icon: "🧭", x: 90, y: 150 },
  { id: "arxiv", label: "arXiv", icon: "📄", x: 300, y: 50 },
  { id: "web", label: "Web", icon: "🌐", x: 300, y: 150 },
  { id: "wiki", label: "Wikipedia", icon: "📚", x: 300, y: 250 },
  { id: "synthesis", label: "Synthesis", icon: "✍️", x: 510, y: 150 },
  { id: "reflection", label: "Reflection", icon: "🔍", x: 710, y: 150 },
];

const EDGES: [string, string][] = [
  ["router", "arxiv"], ["router", "web"], ["router", "wiki"],
  ["arxiv", "synthesis"], ["web", "synthesis"], ["wiki", "synthesis"],
  ["synthesis", "reflection"],
];

const node = (id: string) => NODES.find((n) => n.id === id)!;

export default function Pipeline({ statuses, round }: { statuses: Statuses; round: number }) {
  return (
    <div className="pipeline glass">
      <svg viewBox="0 0 800 300" role="img" aria-label="Agent pipeline progress">
        {EDGES.map(([from, to]) => {
          const a = node(from);
          const b = node(to);
          const d = `M ${a.x} ${a.y} C ${(a.x + b.x) / 2} ${a.y}, ${(a.x + b.x) / 2} ${b.y}, ${b.x} ${b.y}`;
          const active = statuses[to] === "running" && statuses[from] !== "skipped";
          const done = statuses[from] === "done" && statuses[to] === "done";
          return (
            <path key={from + to} d={d} className={`edge ${active ? "active" : ""} ${done ? "done" : ""}`} />
          );
        })}
        {NODES.map((n, i) => {
          const status = statuses[n.id] ?? "idle";
          return (
            <motion.g
              key={n.id}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: status === "skipped" ? 0.35 : 1, scale: 1 }}
              transition={{ delay: i * 0.08, type: "spring" }}
              style={{ transformOrigin: `${n.x}px ${n.y}px` }}
              className={`node ${status}`}
            >
              {status === "running" && (
                <motion.circle
                  cx={n.x} cy={n.y} className="pulse"
                  initial={{ r: 30, opacity: 0.8 }}
                  animate={{ r: 52, opacity: 0 }}
                  transition={{ duration: 1.3, repeat: Infinity }}
                />
              )}
              <circle cx={n.x} cy={n.y} r={30} />
              <text x={n.x} y={n.y + 8} className="icon">{n.icon}</text>
              <text x={n.x} y={n.y + 47} className="label">{n.label}</text>
            </motion.g>
          );
        })}
      </svg>
      {round > 1 && (
        <motion.span className="badge" initial={{ scale: 0 }} animate={{ scale: 1 }}>
          🔁 Round {round}
        </motion.span>
      )}
    </div>
  );
}
