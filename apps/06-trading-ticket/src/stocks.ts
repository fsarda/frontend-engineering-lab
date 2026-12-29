import { createCatalog, createInstruments } from "@lab/data-sim";
import type { Recorder } from "@lab/perf-kit";

export interface Stock {
  symbol: string;
  name: string;
  /** Starting price, in euros. */
  price: number;
}

export interface StockResults {
  query: string;
  stocks: readonly Stock[];
  error?: string;
}

export const NO_STOCKS: StockResults = { query: "", stocks: [] };
export type SearchStocks = (query: string, signal?: AbortSignal) => Promise<StockResults>;

const COUNT = 2_000;
const MAX_RESULTS = 8;
const prices = createInstruments(COUNT);

const stocks = createCatalog(COUNT).map(({ name, id }, index): Stock => {
  const initials = name.split(" ", 3).map((word) => word[0]);
  return { symbol: `${initials.join("")}${id + 1}`, name, price: prices[index]!.price };
});
const searchable = stocks.map((stock) => ({ stock, text: `${stock.symbol} ${stock.name}`.toLowerCase() }));

/** A search service that runs in the page. As in case 4, short queries take longer. */
export function createStockSearch(recorder: Recorder): SearchStocks {
  return (query, signal) =>
    new Promise((resolve, reject) => {
      signal?.throwIfAborted();
      recorder.record("request", 1);
      const timer = setTimeout(
        () => {
          const text = query.toLowerCase();
          const matches = searchable.filter((entry) => entry.text.includes(text)).slice(0, MAX_RESULTS);
          resolve({ query, stocks: matches.map(({ stock }) => stock) });
        },
        Math.max(100, 1_000 - query.length * 180),
      );
      signal?.addEventListener("abort", () => {
        clearTimeout(timer);
        reject(signal.reason);
      });
    });
}

export function toErrorStocks(query: string, error: unknown): StockResults {
  return { query, stocks: [], error: error instanceof Error ? error.message : String(error) };
}
