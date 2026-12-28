# 5. UI observability

Status: planned. Nothing is built or measured yet.

**Problem.** Performance is only known on the developer's machine.

**Hypothesis.** Without data from real sessions, regressions reach users before anyone notices.

**Planned fix.** A panel that collects Web Vitals, long animation frames and custom marks from cases 1 to 4, with optional export to OpenTelemetry.

**Metrics.** INP, LCP, CLS, long animation frames, custom marks.
