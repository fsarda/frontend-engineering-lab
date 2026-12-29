import { createInstruments } from "@lab/data-sim";
import { averageFps, longTaskShare, samplesPerSecond, type PerfReport, type Recorder, type VisitCollector } from "@lab/perf-kit";
import { CommitProfiler, useVisitRun } from "@lab/perf-kit/react";
import { Choice, labelOf, LiveResults } from "@lab/ui";
import { useState } from "react";
import { PriceBoard } from "./PriceBoard.tsx";
import { usePrices, type Version } from "./usePrices.ts";

const SOURCE_URL = "https://github.com/fsarda/frontend-engineering-lab/tree/main/apps/01-stream-bursts";
const VERSIONS = [
  { value: "naive", label: "Naive" },
  { value: "optimized", label: "Optimized" },
] as const;
const RATES = [1_000, 5_000, 10_000].map((value) => ({ value, label: value.toLocaleString("en") }));
const instruments = createInstruments(300);

const results = (report: PerfReport) => ({
  "Frames per second": averageFps(report).toFixed(0),
  "React commits per second": samplesPerSecond(report, "commit:board").toFixed(0),
  "Main thread in long tasks": `${longTaskShare(report).toFixed(0)}%`,
  "Data to DOM, median": `${(report.metrics["data-to-dom"]?.median ?? 0).toFixed(0)} ms`,
});

function LiveBoard(props: Omit<Parameters<typeof usePrices>[0], "instruments">) {
  return <PriceBoard prices={usePrices({ instruments, ...props })} />;
}

export function App({ recorder, visit }: { recorder: Recorder; visit: VisitCollector }) {
  const [version, setVersion] = useState<Version>("naive");
  const [messagesPerSecond, setMessagesPerSecond] = useState(5_000);
  const [running, setRunning] = useState(false);
  // A new key restarts the board and its results whenever a setting changes.
  const run = `${version}-${messagesPerSecond}`;
  useVisitRun(visit, `${labelOf(VERSIONS, version)}, ${labelOf(RATES, messagesPerSecond)} messages/s`, running);

  return (
    <main>
      <p>
        <a href="../">All cases</a>
      </p>
      <h1>Stream bursts</h1>
      <p>
        A feed sends thousands of prices per second to {instruments.length} instruments. The naive version updates React
        state for every message. The optimized version keeps the latest price per instrument and updates once per frame.{" "}
        <a href={SOURCE_URL}>How it works, and results</a>
      </p>
      <p>
        On a fast computer both versions may look smooth. To see the difference, open Chrome DevTools, go to Performance
        and set CPU to "4x slowdown".
      </p>

      <div className="controls">
        <Choice label="Version" value={version} options={VERSIONS} onChange={setVersion} />
        <Choice
          label="Messages per second"
          value={messagesPerSecond}
          options={RATES}
          onChange={setMessagesPerSecond}
        />
        <button type="button" onClick={() => setRunning(!running)}>
          {running ? "Stop feed" : "Start feed"}
        </button>
        <label>
          Type here while it runs <input type="text" autoComplete="off" />
        </label>
      </div>

      <LiveResults key={`results-${run}`} recorder={recorder} running={running} results={results} />

      <h2>Prices</h2>
      <CommitProfiler id="board" recorder={recorder}>
        <LiveBoard
          key={run}
          version={version}
          messagesPerSecond={messagesPerSecond}
          running={running}
          recorder={recorder}
        />
      </CommitProfiler>
    </main>
  );
}
