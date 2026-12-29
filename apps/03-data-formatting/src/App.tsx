import { averageFps, longTaskShare, type PerfReport, type Recorder, type VisitCollector } from "@lab/perf-kit";
import { useVisitRun } from "@lab/perf-kit/react";
import { Choice, labelOf, LiveResults } from "@lab/ui";
import { useState } from "react";
import { BulkFormat } from "./BulkFormat.tsx";
import { FormatCostTable } from "./FormatCostTable.tsx";
import { LiveTable, type Formatting } from "./LiveTable.tsx";
import { createQuotes } from "./quotes.ts";

const SOURCE_URL = "https://github.com/fsarda/frontend-engineering-lab/tree/main/apps/03-data-formatting";
const MESSAGES_PER_SECOND = 5_000;
const FORMATTING = [
  { value: "new", label: "New formatters in render" },
  { value: "cached", label: "Cached formatters in render" },
  { value: "pipeline", label: "Cached formatters in the stream" },
] as const;
const LOCALES = [
  { value: "en-US", label: "English (US)" },
  { value: "es-ES", label: "Spanish (Spain)" },
  { value: "ja-JP", label: "Japanese" },
] as const;
const quotes = createQuotes(300);

const results = (report: PerfReport) => ({
  "Frames per second": averageFps(report).toFixed(0),
  "Time per update, median": `${(report.metrics.update?.median ?? 0).toFixed(1)} ms`,
  "Rows per update": (report.metrics["rows-per-update"]?.median ?? 0).toFixed(0),
  "Main thread in long tasks": `${longTaskShare(report).toFixed(0)}%`,
});

export function App({ recorder, visit }: { recorder: Recorder; visit: VisitCollector }) {
  const [formatting, setFormatting] = useState<Formatting>("new");
  const [locale, setLocale] = useState<string>("en-US");
  const [running, setRunning] = useState(false);
  // A new key restarts the table and its results whenever a setting changes.
  const run = `${formatting}-${locale}`;
  useVisitRun(visit, labelOf(FORMATTING, formatting), running);

  return (
    <main>
      <p>
        <a href="../">All cases</a>
      </p>
      <h1>Data formatting</h1>
      <p>
        A table of {quotes.length} instruments receives {MESSAGES_PER_SECOND.toLocaleString("en")} prices per second.
        Every change formats a price, a percentage, a compact amount and a time.{" "}
        <a href={SOURCE_URL}>How it works, and results</a>
      </p>

      <div className="controls">
        <Choice label="Formatting" value={formatting} options={FORMATTING} onChange={setFormatting} />
        <Choice label="Locale" value={locale} options={LOCALES} onChange={setLocale} />
        <button type="button" onClick={() => setRunning(!running)}>
          {running ? "Stop feed" : "Start feed"}
        </button>
      </div>

      <LiveResults key={`results-${run}`} recorder={recorder} running={running} results={results} />

      {/* These two reset the recorder or block the page, so they wait until the feed stops. */}
      <FormatCostTable key={`cost-${locale}`} locale={locale} recorder={recorder} disabled={running} />
      <BulkFormat key={`bulk-${locale}`} locale={locale} recorder={recorder} disabled={running} />

      <h2>Quotes</h2>
      <LiveTable
        key={run}
        quotes={quotes}
        messagesPerSecond={MESSAGES_PER_SECOND}
        running={running}
        locale={locale}
        formatting={formatting}
        recorder={recorder}
      />
    </main>
  );
}
