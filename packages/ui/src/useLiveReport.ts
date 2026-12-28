import type { PerfReport, Recorder } from "@lab/perf-kit";
import { useEffect, useState } from "react";

const REFRESH_MS = 1000;

/** Restarts the recorder when `running` turns on, then returns a fresh report every second. */
export function useLiveReport(recorder: Recorder, running: boolean): PerfReport | undefined {
  const [report, setReport] = useState<PerfReport>();

  useEffect(() => {
    if (!running) return;
    recorder.reset();
    setReport(undefined);
    const refresh = setInterval(() => setReport(recorder.report()), REFRESH_MS);
    return () => clearInterval(refresh);
  }, [recorder, running]);

  return report;
}
