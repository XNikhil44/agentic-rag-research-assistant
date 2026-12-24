export interface Citation {
  number: number;
  source: string;
  title: string;
  url: string;
  snippet: string;
}

export interface Result {
  final_answer: string;
  citations: Citation[] | null;
  all_docs: unknown[] | null;
  iteration: number;
  is_complete: boolean;
  critique: string | null;
}

export type ResearchEvent =
  | { type: "node"; node: string; trace: string[]; again?: boolean }
  | ({ type: "result" } & Result)
  | { type: "error"; message: string };

/** POST the question and call onEvent for each line the server streams back. */
export async function research(
  query: string,
  onEvent: (event: ResearchEvent) => void,
  signal: AbortSignal,
  context = "",
): Promise<void> {
  const response = await fetch("/api/research", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, context }),
    signal,
  });
  if (!response.ok || !response.body) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.detail === "string" ? body.detail : `Server error ${response.status}`);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) {
      if (buffer.trim()) onEvent(JSON.parse(buffer) as ResearchEvent);
      break;
    }
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line) onEvent(JSON.parse(line) as ResearchEvent);
  }
}
