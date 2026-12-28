import { averageFps, type PerfReport } from "@lab/perf-kit";
import type { Page } from "playwright";

export interface Scenario {
  name: string;
  /** Path of the built app inside `dist/`. */
  path: string;
  /** Puts the page in the state to measure. */
  setup(page: Page): Promise<void>;
  /** Metrics that must be present, so a broken page fails instead of reporting zeros. */
  expects: string[];
  /** The figures to publish, calculated from the report of one run. */
  results: Record<string, (report: PerfReport) => number>;
}

const perSecond = (metric: string) => (report: PerfReport) =>
  ((report.metrics[metric]?.count ?? 0) * 1000) / report.durationMs;

/** No long tasks is a valid result, so a missing metric counts as zero. */
const longTaskShare = (report: PerfReport) =>
  ((report.metrics["long-task"]?.total ?? 0) * 100) / report.durationMs;

function streamBursts(version: "Naive" | "Optimized", rate: string): Scenario {
  return {
    name: `stream-bursts-${version.toLowerCase()}-${rate.replace(",", "")}`,
    path: "/01-stream-bursts/",
    async setup(page) {
      await page.getByRole("radio", { name: version }).check();
      await page.getByRole("radio", { name: rate, exact: true }).check();
      await page.getByRole("button", { name: "Start feed" }).click();
    },
    expects: ["frame", "commit:board", "data-to-dom"],
    results: {
      "average fps": averageFps,
      "p95 frame (ms)": ({ metrics }) => metrics.frame!.p95,
      "long tasks (% of time)": longTaskShare,
      "commits per second": perSecond("commit:board"),
      "median data-to-dom (ms)": ({ metrics }) => metrics["data-to-dom"]!.median,
    },
  };
}

export const scenarios: Scenario[] = [
  {
    name: "toolkit-check",
    path: "/",
    async setup(page) {
      await page.getByLabel("Messages per second").selectOption("10000");
      await page.getByRole("button", { name: "Start feed" }).click();
      await page.getByRole("button", { name: "Block for 300 ms" }).click();
    },
    expects: ["frame", "long-task", "delivery", "commit:toolkit-check"],
    results: { "average fps": averageFps },
  },
  ...["1,000", "5,000", "10,000"].flatMap((rate) => [
    streamBursts("Naive", rate),
    streamBursts("Optimized", rate),
  ]),
];
