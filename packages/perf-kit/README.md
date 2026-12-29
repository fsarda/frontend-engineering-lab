# perf-kit

Shared measurement for every case, so results can be compared.

| Metric | Source | Unit |
| --- | --- | --- |
| `frame` | `requestAnimationFrame` | ms between frames |
| `long-task`, `long-animation-frame` | `PerformanceObserver` | ms |
| `interaction` | Event Timing API | ms from input to paint, if 16 or more |
| `commit:<id>` | React `<Profiler>` | ms per commit |
| `INP`, `LCP`, `CLS` | `web-vitals` | ms, ms, score |
| your own | `recorder.measureSince(name, start)` | ms |

```tsx
import { startSession } from "@lab/perf-kit";
import { CommitProfiler } from "@lab/perf-kit/react";

const { recorder } = startSession();

<CommitProfiler id="grid" recorder={recorder}>
  <Grid />
</CommitProfiler>;

recorder.report(); // { durationMs, metrics: { frame: { count, min, median, p95, max, total }, … } }
```

## Visits

Pass the case and its marks to save what each visit measures, for the [panel of case 5](../../apps/05-ui-observability):

```tsx
const { recorder, visit } = startSession({ app: "02-large-grid", marks: ["commit:grid"] });

// In a component: counts samples towards this version while `running` is on.
useVisitRun(visit, "Visible rows", running);
```

Visits use histograms with fixed buckets, so their size does not grow and they can be added up.

## Limits

- `averageFps(report)` gives frames per second over the whole report. It counts frozen time, which a median of short samples hides.
- Chromium supports every metric. Other browsers may lack `long-task` or `long-animation-frame`.
- `<Profiler>` needs React's profiling build. [`vite.shared.ts`](../../vite.shared.ts) sets it up.
- Samples stay in memory until `recorder.reset()`.
