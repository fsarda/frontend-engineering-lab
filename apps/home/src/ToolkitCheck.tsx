import { createInstruments, priceFeed } from "@lab/data-sim";
import type { Recorder } from "@lab/perf-kit";
import { useLiveReport } from "@lab/ui";
import { useEffect, useState } from "react";

const RATES = [100, 1_000, 10_000];
const instruments = createInstruments(500);

function blockMainThread(ms: number) {
  const end = performance.now() + ms;
  while (performance.now() < end);
}

/** Runs the simulated feed and shows what perf-kit records while it does. */
export function ToolkitCheck({ recorder }: { recorder: Recorder }) {
  const [rate, setRate] = useState(1_000);
  const [running, setRunning] = useState(false);
  const report = useLiveReport(recorder, running);

  useEffect(() => {
    if (!running) return;
    const subscription = priceFeed({ instruments, messagesPerSecond: rate }).subscribe(({ sentAt }) =>
      recorder.record("delivery", performance.now() - sentAt),
    );
    return () => subscription.unsubscribe();
  }, [rate, running, recorder]);

  return (
    <section aria-labelledby="toolkit">
      <h2 id="toolkit">Toolkit check</h2>
      <p>
        Runs the simulated price feed and shows what the shared measurement kit records. Block the main thread to see a
        long task appear and the frame rate drop.
      </p>

      <div className="controls">
        <label>
          Messages per second{" "}
          <select value={rate} onChange={(event) => setRate(Number(event.target.value))}>
            {RATES.map((value) => (
              <option key={value} value={value}>
                {value.toLocaleString("en")}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => setRunning(!running)}>
          {running ? "Stop feed" : "Start feed"}
        </button>
        <button type="button" onClick={() => blockMainThread(300)}>
          Block for 300 ms
        </button>
      </div>

      {report && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">Metric</th>
                <th scope="col">Samples</th>
                <th scope="col">Median</th>
                <th scope="col">Min</th>
                <th scope="col">Max</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(report.metrics).map(([name, metric]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{metric.count}</td>
                  <td>{metric.median.toFixed(1)}</td>
                  <td>{metric.min.toFixed(1)}</td>
                  <td>{metric.max.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
