import { averageFps, longTaskShare, samplesPerSecond, type PerfReport } from "@lab/perf-kit";
import type { Page } from "playwright";

export interface Scenario {
  name: string;
  /** Path of the built app inside `dist/`. */
  path: string;
  /** Chooses the settings to measure. Runs at full CPU speed. */
  setup(page: Page): Promise<void>;
  /** Starts the work to measure. Runs with the CPU throttled. */
  start(page: Page): Promise<void>;
  /** Metrics that must be present, so a broken page fails instead of reporting zeros. */
  expects: string[];
  /** The figures to publish, calculated from the report of one run. */
  results: Record<string, (report: PerfReport) => number>;
}

const startFeed = (page: Page) => page.getByRole("button", { name: "Start feed" }).click();

function streamBursts(version: "Naive" | "Optimized", rate: string): Scenario {
  return {
    name: `stream-bursts-${version.toLowerCase()}-${rate.replace(",", "")}`,
    path: "/01-stream-bursts/",
    async setup(page) {
      await page.getByRole("radio", { name: version }).check();
      await page.getByRole("radio", { name: rate, exact: true }).check();
    },
    start: startFeed,
    expects: ["frame", "commit:board", "data-to-dom"],
    results: {
      "average fps": averageFps,
      "p95 frame (ms)": ({ metrics }) => metrics.frame!.p95,
      "long tasks (% of time)": longTaskShare,
      "commits per second": (report) => samplesPerSecond(report, "commit:board"),
      "median data-to-dom (ms)": ({ metrics }) => metrics["data-to-dom"]!.median,
    },
  };
}

function largeGrid(name: string, rows: string, updates: string): Scenario {
  return {
    name: `large-grid-${name}`,
    path: "/02-large-grid/",
    async setup(page) {
      await page.getByRole("radio", { name: rows }).check();
      await page.getByRole("radio", { name: updates, exact: true }).check();
    },
    start: startFeed,
    expects: ["frame", "commit:grid", "rows-rendered"],
    results: {
      "average fps": averageFps,
      "p95 frame (ms)": ({ metrics }) => metrics.frame!.p95,
      "long tasks (% of time)": longTaskShare,
      "median commit (ms)": ({ metrics }) => metrics["commit:grid"]!.median,
      "median rows rendered per commit": ({ metrics }) => metrics["rows-rendered"]!.median,
      "DOM elements": ({ metrics }) => metrics["dom-elements"]!.median,
      "JS heap (MB)": ({ metrics }) => metrics["heap-mb"]!.median,
    },
  };
}

export const scenarios: Scenario[] = [
  {
    name: "toolkit-check",
    path: "/",
    async setup(page) {
      await page.getByLabel("Messages per second").selectOption("10000");
    },
    async start(page) {
      await startFeed(page);
      await page.getByRole("button", { name: "Block for 300 ms" }).click();
    },
    expects: ["frame", "long-task", "delivery", "commit:toolkit-check"],
    results: { "average fps": averageFps },
  },
  ...["1,000", "5,000", "10,000"].flatMap((rate) => [
    streamBursts("Naive", rate),
    streamBursts("Optimized", rate),
  ]),
  largeGrid("all-root", "All rows", "Root state"),
  largeGrid("all-memo", "All rows", "Root state and memo"),
  largeGrid("all-subscriptions", "All rows", "Subscription per row"),
  largeGrid("visible-root", "Visible rows", "Root state"),
  largeGrid("visible-memo", "Visible rows", "Root state and memo"),
  largeGrid("visible-subscriptions", "Visible rows", "Subscription per row"),
];
