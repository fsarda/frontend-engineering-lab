import { priceFeed, type Instrument, type PriceTick } from "@lab/data-sim";
import type { Recorder } from "@lab/perf-kit";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { conflateByKey } from "./conflate.ts";

export type Version = "naive" | "optimized";
export type Prices = ReadonlyMap<string, number>;

interface Options {
  instruments: readonly Instrument[];
  messagesPerSecond: number;
  version: Version;
  running: boolean;
  recorder: Recorder;
}

/** Keeps the current price of every instrument in React state. */
export function usePrices({ instruments, messagesPerSecond, version, running, recorder }: Options): Prices {
  const [prices, setPrices] = useState<Prices>(() => new Map(instruments.map(({ id, price }) => [id, price])));
  const oldestPending = useRef<number>(undefined);

  useEffect(() => {
    if (!running) return;

    function show(ticks: Iterable<PriceTick>) {
      const changes = [...ticks];
      for (const { sentAt } of changes) {
        oldestPending.current = Math.min(oldestPending.current ?? sentAt, sentAt);
      }
      setPrices((current) => {
        const next = new Map(current);
        for (const { id, price } of changes) next.set(id, price);
        return next;
      });
    }

    const feed = priceFeed({ instruments, messagesPerSecond });
    const subscription =
      version === "naive"
        ? feed.subscribe((tick) => show([tick]))
        : feed.pipe(conflateByKey((tick) => tick.id)).subscribe((ticks) => {
            // This runs inside an animation frame. Without flushSync, React
            // would render in a later task, and the prices would miss this frame.
            flushSync(() => show(ticks.values()));
          });

    return () => {
      subscription.unsubscribe();
      oldestPending.current = undefined;
    };
  }, [instruments, messagesPerSecond, version, running, recorder]);

  // Runs once the new prices are in the DOM: how old was the oldest of them?
  useLayoutEffect(() => {
    if (oldestPending.current === undefined) return;
    recorder.measureSince("data-to-dom", oldestPending.current);
    oldestPending.current = undefined;
  }, [prices, recorder]);

  return prices;
}
