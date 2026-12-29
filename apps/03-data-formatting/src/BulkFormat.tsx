import type { Recorder } from "@lab/perf-kit";
import { useState } from "react";
import { formatAsText, formatInWorker } from "./bulk.ts";
import { createQuotes } from "./quotes.ts";

const ROWS = 100_000;

type Thread = "main" | "worker";

interface Outcome {
  thread: Thread;
  totalMs: number;
  longestFrameMs: number;
}

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

export function BulkFormat({ locale, recorder, disabled }: { locale: string; recorder: Recorder; disabled: boolean }) {
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>();
  const [error, setError] = useState<string>();

  async function run(thread: Thread) {
    setPending(true);
    setOutcome(undefined);
    setError(undefined);
    try {
      const request = { quotes: createQuotes(ROWS), locale };
      // Let the page show that it is busy, and leave earlier frames out of the measurement.
      await nextFrame();
      await nextFrame();
      recorder.reset();

      const start = performance.now();
      await (thread === "main" ? formatAsText(request) : formatInWorker(request));
      const totalMs = performance.now() - start;

      // The frame that was held up is only reported once it is over.
      await nextFrame();
      await nextFrame();
      const longestFrameMs = recorder.report().metrics.frame?.max ?? 0;
      recorder.record("bulk-total", totalMs);
      recorder.record("bulk-longest-frame", longestFrameMs);
      setOutcome({ thread, totalMs, longestFrameMs });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="bulk">
      <h2 id="bulk">Format {ROWS.toLocaleString("en")} rows</h2>
      <p>Formats a whole data set at once, as an export would, with cached formatters.</p>
      <div className="controls">
        <button type="button" onClick={() => run("main")} disabled={disabled || pending}>
          On the main thread
        </button>
        <button type="button" onClick={() => run("worker")} disabled={disabled || pending}>
          In a Web Worker
        </button>
      </div>
      <p role="status">
        {pending && "Formatting…"}
        {error}
        {outcome &&
          `${outcome.thread === "main" ? "Main thread" : "Web Worker"}: ready in ${outcome.totalMs.toFixed(0)} ms. ` +
            `The page froze for up to ${outcome.longestFrameMs.toFixed(0)} ms.`}
      </p>
    </section>
  );
}
