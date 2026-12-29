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

const medianOf = (metric: string) => (report: PerfReport) => report.metrics[metric]!.median;

function liveFormatting(name: string, label: string): Scenario {
  return {
    name: `data-formatting-live-${name}`,
    path: "/03-data-formatting/",
    async setup(page) {
      await page.getByRole("radio", { name: label }).check();
    },
    start: startFeed,
    expects: ["frame", "update"],
    results: {
      "average fps": averageFps,
      "p95 frame (ms)": ({ metrics }) => metrics.frame!.p95,
      "long tasks (% of time)": longTaskShare,
      "median update (ms)": medianOf("update"),
      "median rows per update": medianOf("rows-per-update"),
    },
  };
}

function bulkFormatting(name: string, button: string): Scenario {
  return {
    name: `data-formatting-bulk-${name}`,
    path: "/03-data-formatting/",
    async setup() {},
    async start(page) {
      await page.getByRole("button", { name: button }).click();
      await page.getByText("ready in").waitFor();
    },
    expects: ["bulk-total", "bulk-longest-frame"],
    results: {
      "time to finish (ms)": medianOf("bulk-total"),
      "longest frame (ms)": medianOf("bulk-longest-frame"),
    },
  };
}

function asyncRace(name: string, label: string): Scenario {
  return {
    name: `async-races-${name}`,
    path: "/04-async-races/",
    async setup(page) {
      await page.getByRole("radio", { name: label, exact: true }).check();
    },
    async start(page) {
      const box = page.getByRole("textbox", { name: "Company" });
      // Short: every response arrives after the last key press.
      await box.pressSequentially("copper", { delay: 120 });
      await page.waitForTimeout(2_500);
      await box.fill("");
      // Long: responses arrive, and render, while typing.
      await box.pressSequentially("northern copper", { delay: 120 });
    },
    expects: ["request", "wrong-when-settled", "time-to-results"],
    results: {
      "requests sent": ({ metrics }) => metrics.request!.count,
      "old results over new": ({ metrics }) => metrics["out-of-order"]?.count ?? 0,
      "searches that end wrong (of 2)": ({ metrics }) => metrics["wrong-when-settled"]!.total,
      "median time to results (ms)": medianOf("time-to-results"),
      // 0 means that every key press took less than 16 ms.
      "slowest key press (ms)": ({ metrics }) => metrics.interaction?.max ?? 0,
    },
  };
}

/** Typing and prices, at the same time. */
function ticketTyping(version: "Naive" | "Optimized", rate: string): Scenario {
  return {
    name: `trading-ticket-typing-${version.toLowerCase()}-${rate.replace(",", "")}`,
    path: "/06-trading-ticket/",
    async setup(page) {
      await page.getByRole("radio", { name: version }).check();
      await page.getByRole("radio", { name: rate, exact: true }).check();
      await fillTicket(page);
      await page.evaluate(() => window.__PERF__!.reset());
    },
    async start(page) {
      const quantity = page.getByLabel("Quantity");
      for (let round = 0; round < 3; round += 1) {
        await quantity.fill("");
        await quantity.pressSequentially("123456", { delay: 120 });
      }
    },
    expects: ["frame", "commit:ticket", "price-on-screen"],
    results: {
      "average fps": averageFps,
      "commits per second": (report) => samplesPerSecond(report, "commit:ticket"),
      "rendering (ms per second)": ({ metrics, durationMs }) => (metrics["commit:ticket"]!.total * 1000) / durationMs,
      "a price stays on screen (ms)": medianOf("price-on-screen"),
      "slowest key press (ms)": ({ metrics }) => metrics.interaction?.max ?? 0,
    },
  };
}

/** One person who wants one order, and presses again when nothing seems to happen. */
function ticketSending(version: "Naive" | "Optimized", broker: string): Scenario {
  return {
    name: `trading-ticket-sending-${version.toLowerCase()}-${broker.toLowerCase().replaceAll(" ", "-")}`,
    path: "/06-trading-ticket/",
    async setup(page) {
      await page.getByRole("radio", { name: version }).check();
      await page.getByRole("radio", { name: broker }).check();
      await fillTicket(page);
      await page.getByLabel("Quantity").fill("100");
      await page.evaluate(() => window.__PERF__!.reset());
    },
    async start(page) {
      const send = page.locator(".ticket [type=submit]");
      if (broker === "Works") await send.dblclick();
      else await send.click();
      if (broker === "Does not answer") {
        await page.waitForTimeout(4_000);
        // The naive button still says that it is sending, but it works.
        await send.click({ force: true });
      }
      await page.waitForTimeout(1_500);
    },
    expects: ["frame"],
    results: { "orders placed": ({ metrics }) => metrics["order-placed"]?.count ?? 0 },
  };
}

async function fillTicket(page: Page) {
  await page.getByRole("combobox", { name: "Stock" }).fill("northern copper");
  await page.getByRole("option").first().click();
  // The radio is under its label, which receives the click.
  await page.getByRole("radio", { name: "Buy" }).check({ force: true });
  await page.getByText("€").first().waitFor();
}

const TICKET_VERSIONS = ["Naive", "Optimized"] as const;

const FORMAT_COSTS = ["Currency", "Percent", "Compact currency", "Time"].flatMap((value) =>
  ["new", "toLocaleString", "cached"].map((method) => `format:${value}:${method}`),
);

const MEASURING_COSTS = ["array", "histogram"].flatMap((name) =>
  ["record", "percentile", "bytes", "p75"].map((figure) => `cost:${name}:${figure}`),
);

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
  liveFormatting("new", "New formatters in render"),
  liveFormatting("cached", "Cached formatters in render"),
  liveFormatting("pipeline", "Cached formatters in the stream"),
  bulkFormatting("main", "On the main thread"),
  bulkFormatting("worker", "In a Web Worker"),
  {
    name: "data-formatting-cost",
    path: "/03-data-formatting/",
    async setup() {},
    async start(page) {
      await page.getByRole("button", { name: "Measure formatting" }).click();
    },
    expects: FORMAT_COSTS,
    results: Object.fromEntries(FORMAT_COSTS.map((metric) => [`${metric} (µs)`, medianOf(metric)])),
  },
  asyncRace("effect", "Naive effect"),
  asyncRace("abort", "Effect with abort"),
  asyncRace("transition", "useTransition"),
  asyncRace("deferred", "useDeferredValue"),
  asyncRace("rxjs", "RxJS"),
  asyncRace("rxjs-transition", "RxJS and transition"),
  {
    name: "ui-observability-cost",
    path: "/01-stream-bursts/",
    // Also checks that a visit to a case reaches the panel.
    async setup(page) {
      await startFeed(page);
      await page.waitForTimeout(500);
      await page.getByRole("button", { name: "Stop feed" }).click();
      await page.goto(new URL("../05-ui-observability/", page.url()).href);
      await page.getByRole("rowheader", { name: "Stream bursts: Naive" }).first().waitFor();
    },
    async start(page) {
      await page.getByRole("button", { name: "Compare" }).click();
    },
    expects: MEASURING_COSTS,
    results: Object.fromEntries(MEASURING_COSTS.map((metric) => [metric, medianOf(metric)])),
  },
  ...["100", "1,000"].flatMap((rate) => TICKET_VERSIONS.map((version) => ticketTyping(version, rate))),
  ...["Works", "Price jumps", "Does not answer"].flatMap((broker) =>
    TICKET_VERSIONS.map((version) => ticketSending(version, broker)),
  ),
];
