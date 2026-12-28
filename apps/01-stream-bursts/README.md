# 1. Stream bursts

Status: planned. Nothing is built or measured yet.

**Problem.** A price stream sends 1,000 to 10,000 messages per second and the UI freezes.

**Hypothesis.** Calling `setState` for every message asks React for far more work than the screen can show.

**Planned fix.** Buffer with RxJS (`bufferTime` or `auditTime` on `animationFrameScheduler`) and keep only the latest value per key.

**Metrics.** FPS, long tasks, React commits, data-to-screen latency.
