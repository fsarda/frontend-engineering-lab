import { averageFps, type Recorder } from "@lab/perf-kit";
import { useLiveReport } from "@lab/ui";

export function LiveResults({ recorder, running }: { recorder: Recorder; running: boolean }) {
  const report = useLiveReport(recorder, running);
  const metrics = report?.metrics;
  const seconds = (report?.durationMs ?? 0) / 1000;

  const results = report && {
    "Frames per second": averageFps(report).toFixed(0),
    "React commits per second": ((metrics?.["commit:board"]?.count ?? 0) / seconds).toFixed(0),
    "Main thread in long tasks": `${((metrics?.["long-task"]?.total ?? 0) / seconds / 10).toFixed(0)}%`,
    "Data to DOM, median": `${(metrics?.["data-to-dom"]?.median ?? 0).toFixed(0)} ms`,
  };

  return (
    <section aria-labelledby="results">
      <h2 id="results">Live results</h2>
      {results ? (
        <dl className="results">
          {Object.entries(results).map(([label, value]) => (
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
