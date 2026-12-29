import { Profiler, useLayoutEffect, type ReactNode } from "react";
import type { Recorder } from "./recorder.ts";
import type { VisitCollector } from "./visits.ts";

interface Props {
  /** Metric name; samples are stored as `commit:<id>`. */
  id: string;
  recorder: Recorder;
  /** Called after each commit, to record something else about it. */
  onCommit?(): void;
  children: ReactNode;
}

/** Records how long React spends rendering `children` in each commit. */
export function CommitProfiler({ id, recorder, onCommit, children }: Props) {
  return (
    <Profiler
      id={id}
      onRender={(_id, _phase, actualDuration) => {
        recorder.record(`commit:${id}`, actualDuration);
        onCommit?.();
      }}
    >
      {children}
    </Profiler>
  );
}

/**
 * Counts samples towards `variant` while `running` is on.
 *
 * A layout effect, because its cleanup runs before `CommitProfiler` reports
 * the commit. A change of variant would otherwise add its first commit to the
 * previous one.
 */
export function useVisitRun(visit: VisitCollector, variant: string, running: boolean): void {
  useLayoutEffect(() => {
    if (!running) return;
    visit.start(variant);
    return () => visit.stop();
  }, [visit, variant, running]);
}
