/**
 * Opens each scenario in Chromium with a slowed-down CPU, several times, and
 * writes the results to `benchmarks/results/`. Run `pnpm build` first.
 *
 *   pnpm bench                    5 runs of 5 s with 4x CPU throttling
 *   pnpm bench --runs 1 --ms 2000
 *   pnpm bench --only optimized   scenarios whose name includes "optimized"
 */
import { mkdir, writeFile } from "node:fs/promises";
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { summarize, type PerfReport } from "@lab/perf-kit";
import { chromium, type Browser } from "playwright";
import { preview } from "vite";
import { scenarios, type Scenario } from "./scenarios.ts";

const { values } = parseArgs({
  options: {
    runs: { type: "string", default: "5" },
    ms: { type: "string", default: "5000" },
    throttle: { type: "string", default: "4" },
    only: { type: "string", default: "" },
  },
});

function positive(name: "runs" | "ms" | "throttle"): number {
  const value = Number(values[name]);
  if (!(value > 0)) throw new Error(`--${name} must be a positive number`);
  return value;
}

const runs = positive("runs");
const durationMs = positive("ms");
const cpuThrottle = positive("throttle");

async function measure(browser: Browser, baseUrl: string, scenario: Scenario): Promise<PerfReport> {
  const page = await browser.newPage();
  try {
    const cdp = await page.context().newCDPSession(page);
    await page.goto(new URL(scenario.path, baseUrl).href);
    await scenario.setup(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuThrottle });
    await scenario.start(page);
    await page.waitForTimeout(durationMs);

    const report = await page.evaluate(() => window.__PERF__?.report());
    if (report) {
      // The report is done, so none of this affects it.
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      await cdp.send("HeapProfiler.collectGarbage");
      const { usedSize } = await cdp.send("Runtime.getHeapUsage");
      report.metrics["heap-mb"] = summarize([usedSize / 1024 / 1024]);
      report.metrics["dom-elements"] = summarize([await page.locator("*").count()]);
    }

    const missing = scenario.expects.filter((metric) => !report?.metrics[metric]);
    if (!report || missing.length > 0) {
      throw new Error(`${scenario.name}: missing metrics: ${missing.join(", ")}`);
    }
    return report;
  } finally {
    await page.close();
  }
}

function median(numbers: number[]): number {
  const sorted = numbers.sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

const root = fileURLToPath(new URL("..", import.meta.url));
const resultsDir = fileURLToPath(new URL("./results/", import.meta.url));
await mkdir(resultsDir, { recursive: true });

const server = await preview({ root, configFile: false, build: { outDir: "dist" }, preview: { port: 0 } });
const browser = await chromium.launch();

try {
  const baseUrl = server.resolvedUrls!.local[0]!;
  for (const scenario of scenarios.filter(({ name }) => name.includes(values.only))) {
    const reports: PerfReport[] = [];
    for (let run = 0; run < runs; run += 1) reports.push(await measure(browser, baseUrl, scenario));

    // One slow run should not decide the result, so take the median of the runs.
    const results = Object.fromEntries(
      Object.entries(scenario.results).map(([label, calculate]) => [label, median(reports.map(calculate))]),
    );
    const result = {
      scenario: scenario.name,
      date: new Date().toISOString(),
      environment: { cpu: cpus()[0]?.model, browser: browser.version(), cpuThrottle, runs, durationMs },
      results,
      reports,
    };
    await writeFile(`${resultsDir}${scenario.name}.json`, `${JSON.stringify(result, null, 2)}\n`);
    console.log(scenario.name);
    console.table(results);
  }
} finally {
  await browser.close();
  await server.close();
}
