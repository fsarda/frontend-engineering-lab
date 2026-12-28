# perf-kit

Shared measurement for every case, so results can be compared.

| Metric | Source | Unit |
| --- | --- | --- |
| `fps` | `requestAnimationFrame` | frames per second |
| `long-task`, `long-animation-frame` | `PerformanceObserver` | ms |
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

recorder.report(); // { durationMs, metrics: { fps: { count, min, median, p95, max, total }, … } }
```

## Limits

- For `fps`, lower is worse: read `median` and `min`. `p95` and `max` describe the best windows.
- Chromium supports every metric. Other browsers may lack `long-task` or `long-animation-frame`.
- `<Profiler>` needs React's profiling build. [`vite.shared.ts`](../../vite.shared.ts) sets it up.
- Samples stay in memory until `recorder.reset()`.
