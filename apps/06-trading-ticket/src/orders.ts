import { comparePrice } from "./comparePrice.ts";
import { priceFor, type Quote, type Side } from "./market.ts";
import type { Stock } from "./stocks.ts";

export type OrderType = "market" | "limit" | "stop";

export interface Order {
  /** Created by the ticket. The service places each ID once, however often it receives it. */
  id: string;
  stock: Stock;
  side: Side;
  type: OrderType;
  quantity: number;
  /** The limit or stop price. */
  price?: number;
  /** Market orders: the price on screen when the order was sent. */
  expectedPrice?: number;
}

/** What the person has typed, before checking it. */
export interface OrderForm {
  stock: Stock | undefined;
  side: Side | undefined;
  type: OrderType;
  quantity: string;
  price: string;
  /** The person has confirmed a price that is far from the market. */
  confirmed: boolean;
}

export type FormErrors = Partial<Record<"stock" | "side" | "quantity" | "price" | "confirmed", string>>;

const MAX_QUANTITY = 1_000_000;

/**
 * Reads a quantity with up to four decimals, after a point or a comma. There
 * are no thousands separators, so "1,000" is one. The ticket shows how it was
 * read, because in English it looks like a thousand.
 */
export function parseQuantity(text: string): number | undefined {
  const quantity = /^\d+([.,]\d{1,4})?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : 0;
  return quantity > 0 && quantity <= MAX_QUANTITY ? quantity : undefined;
}

export function parsePrice(text: string): number | undefined {
  const price = /^\d+([.,]\d{1,2})?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : 0;
  return price > 0 ? price : undefined;
}

type Checked = { errors: FormErrors; order?: undefined } | { errors?: undefined; order: Omit<Order, "id"> };

/** @param quote The price on screen. */
export function checkForm(form: OrderForm, quote: Quote | undefined): Checked {
  const { stock, side, type } = form;
  const quantity = parseQuantity(form.quantity);
  const price = type === "market" ? undefined : parsePrice(form.price);
  const errors: FormErrors = {};

  if (!stock) errors.stock = "Choose a stock from the list.";
  else if (!quote) errors.stock = "Wait for the first price of this stock.";
  if (!side) errors.side = "Choose buy or sell.";
  if (!quantity) errors.quantity = "Enter a number up to a million, such as 100 or 1.5, with up to four decimals.";
  if (type !== "market") {
    if (!price) errors.price = "Enter a price, such as 101.50.";
    else if (side && quote) {
      const verdict = comparePrice({ side, type, price }, quote)?.verdict;
      if (verdict === "wrong-side") {
        errors.price = `A stop to ${side} must be ${side === "buy" ? "above" : "below"} the current price.`;
      } else if (verdict === "far" && !form.confirmed) {
        errors.confirmed = "Confirm this price, or change it.";
      }
    }
  }

  if (!stock || !side || !quantity || !quote || Object.keys(errors).length > 0) return { errors };
  return { order: { stock, side, type, quantity, ...(price === undefined ? {} : { price }) } };
}

/** True when a waiting order can be filled at this quote. */
export function isTriggered({ side, type, price }: Pick<Order, "side" | "type" | "price">, quote: Quote): boolean {
  if (type === "market" || price === undefined) return true;
  const current = priceFor(quote, side);
  // A limit waits for a better price. A stop waits for a worse one.
  return (type === "limit") === (side === "buy") ? current <= price : current >= price;
}
