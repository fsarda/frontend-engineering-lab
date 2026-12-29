import { createInstruments } from "@lab/data-sim";
import { averageFps, longTaskShare, type PerfReport, type Recorder, type VisitCollector } from "@lab/perf-kit";
import { CommitProfiler, useVisitRun } from "@lab/perf-kit/react";
import { Choice, labelOf, LiveResults } from "@lab/ui";
import { useState } from "react";
import type { RowsInDom } from "./GridTable.tsx";
import { LiveGrid, type Updates } from "./LiveGrid.tsx";
import { rowRenders } from "./rows.tsx";

const SOURCE_URL = "https://github.com/fsarda/frontend-engineering-lab/tree/main/apps/02-large-grid";
const MESSAGES_PER_SECOND = 5_000;
const ROWS = [
  { value: "all", label: "All rows" },
  { value: "visible", label: "Visible rows" },
] as const;
const UPDATES = [
  { value: "root", label: "Root state" },
  { value: "memo", label: "Root state and memo" },
  { value: "subscriptions", label: "Subscription per row" },
] as const;
const instruments = createInstruments(10_000);

const results = (report: PerfReport) => ({
  "Frames per second": averageFps(report).toFixed(0),
  "Commit time, median": `${(report.metrics["commit:grid"]?.median ?? 0).toFixed(1)} ms`,
  "Rows rendered per commit": (report.metrics["rows-rendered"]?.median ?? 0).toLocaleString("en"),
  "Main thread in long tasks": `${longTaskShare(report).toFixed(0)}%`,
});

export function App({ recorder, visit }: { recorder: Recorder; visit: VisitCollector }) {
  const [rowsInDom, setRowsInDom] = useState<RowsInDom>("all");
  const [updates, setUpdates] = useState<Updates>("root");
  const [running, setRunning] = useState(false);
  // A new key restarts the grid and its results whenever a setting changes.
  const run = `${rowsInDom}-${updates}`;
  useVisitRun(visit, `${labelOf(ROWS, rowsInDom)}, ${labelOf(UPDATES, updates)}`, running);

  function recordRowRenders() {
    recorder.record("rows-rendered", rowRenders.count);
    rowRenders.count = 0;
  }

  return (
    <main>
      <p>
        <a href="../">All cases</a>
      </p>
      <h1>Large live grid</h1>
      <p>
        A table with {instruments.length.toLocaleString("en")} rows receives{" "}
        {MESSAGES_PER_SECOND.toLocaleString("en")} price changes per second. Combine the two settings to see what each
        technique contributes. <a href={SOURCE_URL}>How it works, and results</a>
      </p>

      <div className="controls">
        <Choice label="Rows in the DOM" value={rowsInDom} options={ROWS} onChange={setRowsInDom} />
        <Choice label="Updates" value={updates} options={UPDATES} onChange={setUpdates} />
        <button type="button" onClick={() => setRunning(!running)}>
          {running ? "Stop feed" : "Start feed"}
        </button>
      </div>

      <LiveResults key={`results-${run}`} recorder={recorder} running={running} results={results} />

      <h2>Prices</h2>
      <CommitProfiler id="grid" recorder={recorder} onCommit={recordRowRenders}>
        <LiveGrid
          key={run}
          instruments={instruments}
          messagesPerSecond={MESSAGES_PER_SECOND}
          running={running}
          rowsInDom={rowsInDom}
          updates={updates}
        />
      </CommitProfiler>
    </main>
  );
}
