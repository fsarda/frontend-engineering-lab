# 2. Large live grid

Status: planned. Nothing is built or measured yet.

**Problem.** A table with 10,000 rows updates live.

**Hypothesis.** State in the root component makes every update re-render the whole table.

**Planned fix.** Virtualize the rows, subscribe per row with `useSyncExternalStore`, and use `memo` with stable keys.

**Metrics.** Commit time, rows rendered per update, memory.
