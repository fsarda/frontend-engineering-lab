# 5. UI observability

A panel that adds up what the other cases measured while someone used them, and can send it to OpenTelemetry and Grafana.

![Grafana dashboard with Web Vitals, frames per second and blocked time for each case and version](../../docs/images/05-grafana.png)

## Problem

The other cases are measured with a benchmark on one machine. That does not say how they perform on another computer, or with other settings.

## Hypothesis

Measuring real use needs three things: little work on the page being measured, data small enough to store and send, and totals that can be added up across visits. Keeping every sample fails the last two, and a histogram should meet all three.

This holds, with one caveat: recording a sample costs about the same either way. The difference is in everything after that.

## Solution

1. **Each case records its visit.** [`visits.ts`](../../packages/perf-kit/src/visits.ts) keeps one histogram per version and metric, the Web Vitals and the five slowest frames. It saves them in `localStorage` every 2 seconds while the case runs, and when the page is hidden.
2. **The panel adds the visits up.** [`aggregate.ts`](src/aggregate.ts) merges the histograms. Averaging the percentiles of each visit would give a wrong result.
3. **The export is one function.** [`otlp.ts`](src/otlp.ts) builds the OTLP/HTTP request without the OpenTelemetry SDK, because the histograms already have the format it needs.
4. **Lighthouse CI covers what happens before release.** [`lighthouserc.json`](../../lighthouserc.json) sets budgets for accessibility, page size, layout shift, LCP and blocking time. A pull request that goes over one fails.

Nothing leaves the browser unless you press "Send visits". Visits hold durations, versions and script names, never the text typed.

## Result

Storing 1,000,000 frame times. Median of 5 runs with 4x CPU throttling. The lowest and highest runs are in brackets.

| | Every sample | Histogram |
| --- | ---: | ---: |
| Record them all | 138 ms (116–168) | 99 ms (89–109) |
| Find the 75th percentile | 3,365 ms (2,733–3,654) | 0.5 ms (0.1–1.0) |
| Size as JSON | 18.6 MB | 147 B |
| 75th percentile | 16.83 ms | 16.83 ms (estimated) |

**Recording is cheap both ways**, at about 0.1 µs per sample.

**The estimate is this good because of where the bucket limits are.** With no limit between 16 and 20 ms, the same data gave 19.3 ms. Limits have to be close together around the values that matter, here 16.7 ms (60 FPS), 50 ms (a long task) and 200 ms (a slow interaction).

**Saving a visit takes about 0.02 ms** for the 2 KB or less that each one took, without throttling.

**How it was measured.** Production build in headless Chromium 159, on a shared cloud machine (Intel Xeon at 2.30 GHz, no GPU). The samples are simulated. [Raw reports](../../docs/results/05-ui-observability.json). To repeat it:

```sh
pnpm build
pnpm bench --only ui-observability
```

## See it in Grafana

Needs Docker. From this folder:

```sh
docker compose -f grafana/compose.yaml up -d
pnpm -w build && pnpm -w preview
```

Use some cases in the local site, open the panel, press "Send visits" and go to http://localhost:3000/d/ui-observability. This container only accepts requests from local pages. To send from the published site, the collector has to allow its origin (CORS).

## Trade-offs

- **It only sees one browser.** `localStorage` is not shared between people, so this shows the technique and not real users in production. That would need a public collector, consent where the law requires it, and sampling.
- **Percentiles are estimates.** The error can be as large as the bucket they fall in.
- **Each visit is a separate series in Prometheus.** That lets the same visit be sent twice without counting it twice. With many users it would be too many series, and a collector should add them up first.
- **The panel and Grafana can differ slightly**, because Prometheus interpolates between visits to find a percentile and the panel does not.
- **Slow frames name the minified file.** Reading them as source code needs source maps.
- **Case 2 has no speed budget.** It opens on its naive version, with 10,000 rows, which is slow on purpose.
- **Some metrics are missing outside Chromium.** The panel shows a slow frame only if the browser reports it.
