import type { Recorder } from "@lab/perf-kit";
import { firstValueFrom, type Subscription } from "rxjs";
import { priceFor, type Market } from "./market.ts";
import { isTriggered, type Order } from "./orders.ts";

const LATENCY_MS = 400;
/** The most a market order can be filled above (or below) the price on screen. */
export const PRICE_TOLERANCE = 0.0015;
const PRICE_JUMP = 0.005;

/** What goes wrong, to try how each version handles it. It affects every other request. */
export type Behavior = "normal" | "price-moves" | "no-answer";

export interface PlacedOrder extends Order {
  status: "waiting" | "filled" | "cancelled";
  fillPrice?: number;
}

export class PriceMovedError extends Error {
  readonly price: number;

  constructor(price: number) {
    super("The price moved");
    this.price = price;
  }
}

/** A broker that runs in the page. It keeps every order it accepts, even if nobody hears back. */
export class OrderService {
  readonly #market: Market;
  readonly #recorder: Recorder;
  readonly #behavior: Behavior;
  readonly #waiting = new Map<string, Subscription>();
  readonly #listeners = new Set<() => void>();
  #orders: readonly PlacedOrder[] = [];
  #requests = 0;
  #stopped = false;

  constructor(market: Market, recorder: Recorder, behavior: Behavior) {
    this.#market = market;
    this.#recorder = recorder;
    this.#behavior = behavior;
  }

  /** Newest first. */
  readonly orders = () => this.#orders;

  readonly subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  };

  /** Rejects with `PriceMovedError` if the price is worse than expected. May never answer. */
  async place(order: Order): Promise<PlacedOrder> {
    this.#requests += 1;
    const misbehaves = this.#behavior !== "normal" && this.#requests % 2 === 1;
    if (misbehaves && this.#behavior === "price-moves") {
      this.#market.moveAgainst(order.stock, order.side, PRICE_JUMP);
    }
    await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

    const placed = this.#find(order.id) ?? (await this.#accept(order));
    return misbehaves && this.#behavior === "no-answer" ? new Promise(() => {}) : placed;
  }

  cancel(id: string): void {
    if (this.#find(id)?.status === "waiting") this.#update(id, { status: "cancelled" });
  }

  stop(): void {
    this.#stopped = true;
    this.#waiting.forEach((subscription) => subscription.unsubscribe());
    this.#waiting.clear();
  }

  #find(id: string): PlacedOrder | undefined {
    return this.#orders.find((order) => order.id === id);
  }

  async #accept(order: Order): Promise<PlacedOrder> {
    const quotes = this.#market.quotes(order.stock);
    const current = priceFor(await firstValueFrom(quotes), order.side);

    if (order.type === "market" && order.expectedPrice !== undefined) {
      const worse = (current / order.expectedPrice - 1) * (order.side === "buy" ? 1 : -1);
      if (worse > PRICE_TOLERANCE) throw new PriceMovedError(current);
    }

    this.#recorder.record("order-placed", 1);
    this.#orders = [{ ...order, status: "waiting" }, ...this.#orders];
    this.#notify();
    if (order.type === "market") {
      this.#update(order.id, { status: "filled", fillPrice: current });
    } else if (!this.#stopped) {
      // The feed can answer at once, before `subscribe` returns.
      const subscription = quotes.subscribe((quote) => {
        if (this.#find(order.id)?.status === "waiting" && isTriggered(order, quote)) {
          this.#update(order.id, { status: "filled", fillPrice: priceFor(quote, order.side) });
        }
      });
      if (this.#find(order.id)!.status === "waiting") this.#waiting.set(order.id, subscription);
      else subscription.unsubscribe();
    }
    return this.#find(order.id)!;
  }

  #update(id: string, change: Partial<PlacedOrder>): void {
    this.#orders = this.#orders.map((order) => (order.id === id ? { ...order, ...change } : order));
    this.#waiting.get(id)?.unsubscribe();
    this.#waiting.delete(id);
    this.#notify();
  }

  #notify(): void {
    this.#listeners.forEach((listener) => listener());
  }
}
