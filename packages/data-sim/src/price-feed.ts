import { Observable } from "rxjs";
import type { Instrument } from "./instruments.ts";

export interface PriceTick extends Instrument {
  /** When the tick was sent, on the page's `performance.now()` clock. */
  sentAt: number;
}

export interface PriceFeedOptions {
  instruments: readonly Instrument[];
  messagesPerSecond: number;
  seed?: number;
  /** The most a price can move in one message, as a fraction of the price. */
  maxMove?: number;
}

/**
 * Simulates a market data socket. Each subscription starts its own feed.
 *
 * The feed runs in a Web Worker so that it behaves like a real socket: each
 * message arrives in its own task, and messages keep coming, and queue up,
 * while the main thread is busy.
 */
export function priceFeed({ instruments, messagesPerSecond, seed = 1, maxMove = 0.001 }: PriceFeedOptions): Observable<PriceTick> {
  return new Observable((subscriber) => {
    const worker = new Worker(new URL("./price-feed.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<PriceTick>) => {
      subscriber.next({ ...data, sentAt: data.sentAt - performance.timeOrigin });
    };
    worker.onerror = (event) => subscriber.error(new Error(event.message || "The price feed worker failed"));
    worker.postMessage({ instruments, messagesPerSecond, seed, maxMove } satisfies Required<PriceFeedOptions>);

    return () => worker.terminate();
  });
}
