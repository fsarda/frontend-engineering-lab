import type { Recorder } from "@lab/perf-kit";
import { useState } from "react";
import { measureFormatCost, type FormatCost } from "./formatCost.ts";

const METHODS = [
  ["new", "New"],
  ["toLocaleString", "toLocaleString"],
  ["cached", "Cached"],
] as const;

export function FormatCostTable({ locale, recorder, disabled }: { locale: string; recorder: Recorder; disabled: boolean }) {
  const [costs, setCosts] = useState<FormatCost[]>();

  function run() {
    const measured = measureFormatCost(locale);
    for (const { label, cost } of measured) {
      for (const [method] of METHODS) recorder.record(`format:${label}:${method}`, cost[method]);
    }
    setCosts(measured);
  }

  return (
    <section aria-labelledby="cost">
      <h2 id="cost">Cost of one value</h2>
      <p>Formats values one by one in a loop. The page stops responding for a second or two.</p>
      <button type="button" onClick={run} disabled={disabled}>
        Measure formatting
      </button>
      {costs && (
        <div className="scroll">
          <table>
            <caption>Microseconds per value</caption>
            <thead>
              <tr>
                <th scope="col">Value</th>
                {METHODS.map(([method, label]) => (
                  <th scope="col" key={method}>
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {costs.map(({ label, cost }) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  {METHODS.map(([method]) => (
                    <td key={method}>{cost[method].toFixed(1)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
