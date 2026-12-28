# 4. Async races

Status: planned. Nothing is built or measured yet.

**Problem.** An autocomplete shows stale results or sends more requests than it needs.

**Hypothesis.** `fetch` in `useEffect` without cancellation lets a slow, old response overwrite a newer one.

**Planned fix.** `switchMap`, `debounceTime` and `distinctUntilChanged`, with retry and backoff, compared with `useDeferredValue` and `useTransition`.

**Metrics.** Requests sent, INP, out-of-order results.
