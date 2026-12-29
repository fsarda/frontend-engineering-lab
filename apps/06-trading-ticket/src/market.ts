import { priceFeed } from "@lab/data-sim";
import { defer, map, shareReplay, type Observable } from "rxjs";
import type { Stock } from "./stocks.ts";

export interface Quote {
  /** What you get when you sell. */
  bid: number;
  /** What you pay when you buy. */
  ask: number;
}

export type Side = "buy" | "sell";

/** Half the distance between the two prices, as a fraction of the price. */
const HALF_SPREAD = 0.0002;
/** Typical price move in one second. It does not depend on how often the price is sent. */
const MOVE_PER_SECOND = 0.0005;

const cents = (price: number) => Math.round(price * 100) / 100;

export function toQuote(price: number): Quote {
  const half = Math.max(0.01, price * HALF_SPREAD);
  return { bid: cents(Math.max(0.01, price - half)), ask: cents(price + half) };
}

export const priceFor = (quote: Quote, side: Side) => (side === "buy" ? quote.ask : quote.bid);

export interface Market {
  /** Live prices. Every subscriber to a stock gets the same ones. */
  quotes(stock: Stock): Observable<Quote>;
  /** Moves the price against whoever is trading on `side`. */
  moveAgainst(stock: Stock, side: Side, fraction: number): void;
}

export function createMarket(messagesPerSecond: number): Market {
  const feeds = new Map<string, Observable<Quote>>();
  const latest = new Map<string, number>();
  const shifts = new Map<string, number>();

  return {
    quotes(stock) {
      const { symbol } = stock;
      let feed = feeds.get(symbol);
      if (!feed) {
        feed = defer(() => {
          // Continue from the last price when someone comes back to a stock.
          shifts.set(symbol, 1);
          return priceFeed({
            instruments: [{ id: symbol, price: latest.get(symbol) ?? stock.price }],
            messagesPerSecond,
            // Independent moves add up with the square root of their number,
            // and a uniform one is typically its maximum divided by √3.
            maxMove: (MOVE_PER_SECOND * Math.sqrt(3)) / Math.sqrt(messagesPerSecond),
          });
        }).pipe(
          map(({ price }) => {
            const shifted = price * shifts.get(symbol)!;
            latest.set(symbol, shifted);
            return toQuote(shifted);
          }),
          shareReplay({ bufferSize: 1, refCount: true }),
        );
        feeds.set(symbol, feed);
      }
      return feed;
    },
    moveAgainst({ symbol }, side, fraction) {
      shifts.set(symbol, (shifts.get(symbol) ?? 1) * (side === "buy" ? 1 + fraction : 1 - fraction));
    },
  };
}
