# 3. Data formatting

A table of 300 instruments receives 5,000 prices per second. Every change formats a price, a percentage, a compact amount and a time.

## Problem

On a slow device (simulated with 4x CPU throttling) the table runs at about 4 FPS. Each update takes over 200 ms, although it only writes text.

## Hypothesis

Creating an `Intl.NumberFormat` inside render costs much more than using one.

**This holds, and `toLocaleString` has the same problem.** With options, it costs about as much as a new formatter, so replacing one with the other gains nothing.

| Microseconds per value | New formatter | `toLocaleString` | Cached formatter |
| --- | ---: | ---: | ---: |
| Currency | 15.9 | 15.9 | 0.3 |
| Percent | 14.7 | 12.5 | 0.3 |
| Compact currency | 17.9 | 17.9 | 0.4 |
| Time | 44.2 | 43.3 | 0.6 |

Without CPU throttling. A cached formatter is about 40 to 75 times cheaper.

## Solution

[`getFormatters`](src/formatters.ts) creates the four formatters once per locale and returns the same ones from then on. The options never change, so the locale is the whole cache key. A general cache for any options would need to turn an object into a key on every call.

The page also compares two other ideas:

- **Formatting in the stream** instead of in render, so that React only receives text.
- **Formatting in a Web Worker**, for 100,000 rows at once.

## Result

### Live table

Median of 5 runs of 5 seconds, with 4x CPU throttling. The lowest and highest runs are in brackets.

| Formatting | Average FPS | Time in long tasks | Time per update | Rows per update |
| --- | ---: | ---: | ---: | ---: |
| New formatters in render | 3.8 (3.1–4.4) | 80% | 216 ms | 299 |
| Cached formatters in render | 16.1 (12.5–19.8) | 47% | 12 ms | 188 |
| Cached formatters in the stream | 13.0 (6.5–17.6) | 59% | 13 ms | 200 |

**The cache is what matters.** It cuts each update from 216 to 12 ms.

**Moving the formatting into the stream makes no difference here.** The rows are memoized, so both versions format exactly the rows that changed. It would help if rows rendered for other reasons.

**Formatting is no longer the limit.** With cached formatters, a trace shows the browser spending more time on layout and painting than on JavaScript. [Case 2](../02-large-grid) deals with that.

### 100,000 rows at once

Median of 5 runs, with cached formatters.

| CPU | Where | Time to finish | Longest freeze |
| --- | --- | ---: | ---: |
| No throttling | Main thread | 208 ms | 217 ms |
| No throttling | Web Worker | 388 ms | 33 ms |
| 4x throttling | Main thread | 1,045 ms | 1,067 ms |
| 4x throttling | Web Worker | 467 ms | 150 ms |

**A worker does not make the work faster; it keeps the page responsive.** Without throttling it takes almost twice as long, because the data has to be copied both ways. Do not compare the finishing times with throttling: Chrome slows down the page but not the worker.

**How it was measured.** Production build in headless Chromium 159, on a shared cloud machine (Intel Xeon at 2.30 GHz, no GPU). Compare the versions with each other rather than reading the figures as what a laptop would do. [Raw reports](../../docs/results/03-data-formatting.json). To repeat it:

```sh
pnpm build
pnpm bench --only data-formatting-live
pnpm bench --only data-formatting-bulk --ms 500
pnpm bench --only data-formatting-bulk --ms 500 --throttle 1
pnpm bench --only data-formatting-cost --ms 500 --throttle 1
```

## Trade-offs

- **The cache never empties.** That is fine for a few locales with fixed options. With options chosen by users, it would need a limit.
- **Formatters keep the time zone they were created with.** If the user's time zone changes while the page is open, times stay in the old one until a reload.
- **Text in state cannot be sorted or added up.** Formatting in the stream means keeping the raw values somewhere else for that.
- **A worker is worth it only for large batches.** For the few hundred values of a live update, the cached formatters already take a few milliseconds, and a worker would add copying and a delay.
