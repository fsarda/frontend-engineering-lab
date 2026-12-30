import { priceFor, type Quote } from "./market.ts";
import type { Order } from "./orders.ts";

/**
 * How much worse than the market a price can be before the ticket asks for
 * confirmation, as a fraction. A stop is always worse than the market, so it
 * needs more room than a limit, which normally never is.
 */
export const FAR_FROM_MARKET = { limit: 0.02, stop: 0.1 };

export interface PriceComparison {
  /** Gain per share against trading now at the market price. Negative is a loss. */
  difference: number;
  /** The same, as a fraction of the market price. */
  fraction: number;
  /**
   * - `better`: the price improves on the market.
   * - `worse`: it loses against the market, and a limit order would fill at once.
   * - `expected-loss`: a stop at a normal distance. Accepting that loss is its purpose.
   * - `far`: it loses so much that it may be a mistake.
   * - `wrong-side`: a stop that the market has already passed, which would fill at once.
   */
  verdict: "better" | "worse" | "expected-loss" | "far" | "wrong-side";
}

/** Compares the limit or stop price of an order with the market. Market orders have nothing to compare. */
export function comparePrice(
  { side, type, price }: Pick<Order, "side" | "type" | "price">,
  quote: Quote,
): PriceComparison | undefined {
  if (type === "market" || price === undefined) return undefined;
  const market = priceFor(quote, side);
  const difference = side === "sell" ? price - market : market - price;
  const fraction = difference / market;

  let verdict: PriceComparison["verdict"];
  if (type === "stop" && difference >= 0) verdict = "wrong-side";
  else if (-fraction > FAR_FROM_MARKET[type]) verdict = "far";
  else if (type === "stop") verdict = "expected-loss";
  else verdict = difference < 0 ? "worse" : "better";

  return { difference, fraction, verdict };
}
