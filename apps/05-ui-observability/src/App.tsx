import type { Recorder } from "@lab/perf-kit";
import { slowestFrames, summarizeRuns, summarizeVitals, type VitalRow } from "./aggregate.ts";
import { CostOfMeasuring } from "./CostOfMeasuring.tsx";
import { Export } from "./Export.tsx";
import { Table } from "./Table.tsx";
import { deleteVisits, useVisits } from "./useVisits.ts";

const SOURCE_URL = "https://github.com/fsarda/frontend-engineering-lab/tree/main/apps/05-ui-observability";
const CASES: Record<string, string> = {
  "01-stream-bursts": "Stream bursts",
  "02-large-grid": "Large live grid",
  "03-data-formatting": "Data formatting",
  "04-async-races": "Async races",
  "06-trading-ticket": "Trading ticket",
};
const caseTitle = (app: string) => CASES[app] ?? app;

const formatMs = (ms: number) => `${ms.toFixed(ms < 10 ? 1 : 0)} ms`;
const formatVital = ({ name, p75 }: VitalRow) => (name === "CLS" ? p75.toFixed(3) : formatMs(p75));

export function App({ recorder }: { recorder: Recorder }) {
  const visits = useVisits();
  const runs = summarizeRuns(visits);
  const vitals = summarizeVitals(visits);
  const frames = slowestFrames(visits);

  return (
    <main>
      <p>
        <a href="../">All cases</a>
      </p>
      <h1>UI observability</h1>
      <p>
        The other cases measure themselves while you use them, and this panel adds up the results. The data stays in this
        browser. <a href={SOURCE_URL}>How it works, and results</a>
      </p>

      {visits.length === 0 ? (
        <section aria-labelledby="empty">
          <h2 id="empty">No visits yet</h2>
          <p>Open a case in another tab, use it for a few seconds and come back:</p>
          <ul>
            {Object.entries(CASES).map(([slug, title]) => (
              <li key={slug}>
                <a href={`../${slug}/`} target="_blank" rel="noreferrer">
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          <section aria-labelledby="runs">
            <h2 id="runs">Cases</h2>
            <p>
              From the last {visits.length} {visits.length === 1 ? "visit" : "visits"} in this browser. It updates while
              a case runs in another window.{" "}
              <button type="button" onClick={deleteVisits}>
                Delete visits
              </button>
            </p>
            <Table
              caption="Only counts time with the case running. Interactions under 16 ms are not reported by browsers."
              columns={[
                { label: "Case and version" },
                { label: "Visits" },
                { label: "Time" },
                { label: "FPS" },
                { label: "Blocked" },
                { label: "Interaction p75" },
              ]}
              rows={runs.map((run) => ({
                key: `${run.app}-${run.variant}`,
                cells: [
                  `${caseTitle(run.app)}: ${run.variant}`,
                  run.visits,
                  `${run.seconds.toFixed(0)} s`,
                  run.fps.toFixed(0),
                  `${run.blocked.toFixed(0)}%`,
                  run.interactionP75 === undefined ? "–" : formatMs(run.interactionP75),
                ],
              }))}
            />
            <Table
              caption="Marks of each case"
              columns={[
                { label: "Case and version" },
                { label: "Mark", text: true },
                { label: "Samples" },
                { label: "p50" },
                { label: "p75" },
                { label: "p95" },
              ]}
              rows={runs.flatMap((run) =>
                run.marks.map((mark) => ({
                  key: `${run.app}-${run.variant}-${mark.name}`,
                  cells: [
                    `${caseTitle(run.app)}: ${run.variant}`,
                    mark.name,
                    mark.count.toLocaleString("en"),
                    formatMs(mark.p50),
                    formatMs(mark.p75),
                    formatMs(mark.p95),
                  ],
                })),
              )}
            />
          </section>

          {vitals.length > 0 && (
            <section aria-labelledby="vitals">
              <h2 id="vitals">Web Vitals</h2>
              <Table
                caption="75th percentile of the visits, all cases together"
                columns={[{ label: "Vital" }, { label: "Visits" }, { label: "p75" }, { label: "Rating", text: true }]}
                rows={vitals.map((vital) => ({
                  key: vital.name,
                  cells: [vital.name, vital.visits, formatVital(vital), vital.rating],
                }))}
              />
            </section>
          )}

          {frames.length > 0 && (
            <section aria-labelledby="frames">
              <h2 id="frames">Slowest frames</h2>
              <Table
                caption="Long animation frames, with the script that took longest"
                columns={[
                  { label: "Case and version" },
                  { label: "Duration" },
                  { label: "Started by", text: true },
                  { label: "Script", text: true },
                ]}
                rows={frames.map((frame, index) => ({
                  key: String(index),
                  cells: [
                    `${caseTitle(frame.app)}: ${frame.variant}`,
                    formatMs(frame.durationMs),
                    frame.invoker || "–",
                    frame.source || "–",
                  ],
                }))}
              />
            </section>
          )}
        </>
      )}

      <Export visits={visits} />
      <CostOfMeasuring recorder={recorder} />
    </main>
  );
}
