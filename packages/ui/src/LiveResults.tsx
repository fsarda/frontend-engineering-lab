import type { PerfReport, Recorder } from "@lab/perf-kit";
import { useLiveReport } from "./useLiveReport.ts";

interface Props {
  recorder: Recorder;
  running: boolean;
  /** Turns a report into the figures to show, by label. */
  results(report: PerfReport): Record<string, string>;
}

/** Shows the main figures of a case, refreshed every second. */
export function LiveResults({ recorder, running, results }: Props) {
  const report = useLiveReport(recorder, running);

  return (
    <section aria-labelledby="results">
      <h2 id="results">Live results</h2>
      {report ? (
        <dl className="results">
          {Object.entries(results(report)).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>{running ? "Measuring…" : "Start the feed to measure it."}</p>
      )}
    </section>
  );
}
