import type { Recorder } from "@lab/perf-kit";
import { useState } from "react";
import { createSamples, measureArray, measureHistogram, recordCost, SAMPLES, type Cost } from "./cost.ts";
import { Table } from "./Table.tsx";

const METHODS = [
  { name: "array", label: "Every sample", measure: measureArray },
  { name: "histogram", label: "Histogram", measure: measureHistogram },
];

function formatBytes(bytes: number): string {
  return bytes < 1_000 ? `${bytes} B` : `${(bytes / 1_000_000).toFixed(1)} MB`;
}

export function CostOfMeasuring({ recorder }: { recorder: Recorder }) {
  const [costs, setCosts] = useState<{ label: string; cost: Cost }[]>();

  function run() {
    const samples = createSamples(SAMPLES);
    setCosts(
      METHODS.map(({ name, label, measure }) => {
        const cost = measure(samples);
        recordCost(recorder, name, cost);
        return { label, cost };
      }),
    );
  }

  return (
    <section aria-labelledby="cost">
      <h2 id="cost">What measuring costs</h2>
      <p>
        Stores {SAMPLES.toLocaleString("en")} frame times in the two ways and finds their 75th percentile. The page stops
        responding for a moment.
      </p>
      <button type="button" onClick={run}>
        Compare
      </button>
      {costs && (
        <Table
          caption={`Cost of ${SAMPLES.toLocaleString("en")} samples`}
          columns={[{ label: "Stored as" }, { label: "Record" }, { label: "Find p75" }, { label: "Size" }, { label: "p75" }]}
          rows={costs.map(({ label, cost }) => ({
            key: label,
            cells: [
              label,
              `${cost.recordMs.toFixed(0)} ms`,
              `${cost.percentileMs.toFixed(1)} ms`,
              formatBytes(cost.bytes),
              `${cost.p75.toFixed(1)} ms`,
            ],
          }))}
        />
      )}
    </section>
  );
}
