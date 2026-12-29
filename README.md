# Frontend engineering lab

Common frontend performance problems, each solved twice (naive and optimized) and measured with the same tools.

## Cases

| Case | Problem | Result |
| --- | --- | --- |
| [1. Stream bursts](apps/01-stream-bursts) | Thousands of messages per second freeze the UI | From 6 to 26 FPS at 10,000 messages/s, with 4x CPU throttling |
| [2. Large live grid](apps/02-large-grid) | 10,000 rows re-render on every update | From 1.4 to 60 FPS, with 4x CPU throttling |
| [3. Data formatting](apps/03-data-formatting) | Formatting thousands of values per second | From 4 to 16 FPS, with 4x CPU throttling; each value about 40 to 75 times cheaper |
| [4. Async races](apps/04-async-races) | Stale results and wasted requests | From 20 requests and wrong results to 2 requests and right ones |
| [5. UI observability](apps/05-ui-observability) | Nobody knows how the UI performs in real use | A million samples in 147 bytes instead of 18.6 MB, with a Grafana dashboard |
| [6. Trading ticket](apps/06-trading-ticket) | Prices change while people decide, and a lost answer can repeat an order | From 2 orders to 1 after a double click or a lost answer |

Each case README covers the problem, the hypothesis, the measurement, the solution, and the result with its trade-offs.

## Structure

```
apps/
  home/           index page and a live check of the shared tools
  01-… to 06-…    one app per case
packages/
  perf-kit/       shared measurement: FPS, long tasks, React commits, Web Vitals, visits
  data-sim/       seeded, simulated data
  streams/        RxJS operators shared by several cases
  ui/             base styles and shared controls
benchmarks/       Playwright runner with CPU throttling
docs/             published results
```

## Run it

Needs Node 22.18 or later and pnpm.

```sh
pnpm install
pnpm dev        # index page
pnpm --filter @lab/stream-bursts dev   # one case
pnpm test
pnpm typecheck
```

To run the benchmarks:

```sh
pnpm --filter @lab/benchmarks exec playwright install chromium
pnpm build
pnpm bench      # 5 runs, 4x CPU throttling, median of the runs
pnpm lighthouse # budgets for every page; needs Chrome
```

## Add a case

1. Add `package.json`, `vite.config.ts` and `index.html` to its folder in `apps/`, using `apps/home` as a model. Pass the folder name to `labConfig`, so that it is published at `/<folder>/`.
2. Call `startSession()` from `@lab/perf-kit` before rendering.
3. Add a scenario for each version to `benchmarks/scenarios.ts`.
4. Set `ready: true` in `apps/home/src/cases.ts`.

## Related

[web-api-playground](https://github.com/fsarda/web-api-playground) has short, framework-free examples of browser APIs.
