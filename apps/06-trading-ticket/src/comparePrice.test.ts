import { expect, test } from "vitest";
import { comparePrice } from "./comparePrice.ts";
import { checkForm, type OrderForm } from "./orders.ts";

const quote = { bid: 100, ask: 101 };

test.each([
  ["sell", "limit", 105, 5, "better"],
  ["sell", "limit", 100, 0, "better"],
  ["sell", "limit", 98, -2, "worse"],
  ["sell", "limit", 97.99, -2.01, "far"],
  ["buy", "limit", 96, 5, "better"],
  ["buy", "limit", 102, -1, "worse"],
  ["buy", "limit", 110, -9, "far"],
  ["sell", "stop", 95, -5, "expected-loss"],
  ["sell", "stop", 89, -11, "far"],
  ["sell", "stop", 100, 0, "wrong-side"],
  ["buy", "stop", 105, -4, "expected-loss"],
  ["buy", "stop", 120, -19, "far"],
  ["buy", "stop", 90, 11, "wrong-side"],
] as const)("%s %s at %d: %d per share, %s", (side, type, price, difference, verdict) => {
  const comparison = comparePrice({ side, type, price }, quote)!;
  expect(comparison.difference).toBeCloseTo(difference);
  expect(comparison.verdict).toBe(verdict);
});

test("a market order has no price to compare", () => {
  expect(comparePrice({ side: "buy", type: "market" }, quote)).toBeUndefined();
});

test("a price far from the market needs confirmation, and a normal one does not", () => {
  const form: OrderForm = {
    stock: { symbol: "A1", name: "A", price: 100 },
    side: "sell",
    type: "limit",
    quantity: "10",
    price: "50",
    confirmed: false,
  };
  expect(Object.keys(checkForm(form, quote).errors!)).toEqual(["confirmed"]);
  expect(checkForm({ ...form, confirmed: true }, quote).order).toMatchObject({ price: 50 });
  expect(checkForm({ ...form, price: "99" }, quote).order).toMatchObject({ price: 99 });
});
