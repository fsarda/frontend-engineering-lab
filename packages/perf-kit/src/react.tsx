import { Profiler, type ReactNode } from "react";
import type { Recorder } from "./recorder.ts";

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
