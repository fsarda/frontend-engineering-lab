import { useEffect, useState } from "react";
import type { Market } from "./market.ts";
import { QuoteStore } from "./QuoteStore.ts";
import type { Stock } from "./stocks.ts";

/**
 * Follows the prices of a stock. It returns the store and not the price, so
 * that a new price renders only the components that read it from the store.
 */
export function useQuotes(market: Market, stock: Stock | undefined): QuoteStore {
  const [store] = useState(() => new QuoteStore());
  useEffect(() => (stock ? store.follow(market.quotes(stock)) : undefined), [store, market, stock]);
  return store;
}
