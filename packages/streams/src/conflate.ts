import { animationFrameScheduler, auditTime, defer, map, tap, type OperatorFunction } from "rxjs";

/**
 * Emits at most once per animation frame, with the latest value for each key
 * that changed since the previous emission. Values replaced before the frame
 * are dropped.
 *
 * It keeps one value per key rather than a buffer of messages, so memory stays
 * bounded in a hidden tab, where frames stop but messages keep arriving.
 */
export function conflateByKey<T, K>(getKey: (value: T) => K): OperatorFunction<T, ReadonlyMap<K, T>> {
  return (source) =>
    defer(() => {
      let latest = new Map<K, T>();
      return source.pipe(
        tap((value) => latest.set(getKey(value), value)),
        auditTime(0, animationFrameScheduler),
        map(() => {
          const changed = latest;
          latest = new Map();
          return changed;
        }),
      );
    });
}
