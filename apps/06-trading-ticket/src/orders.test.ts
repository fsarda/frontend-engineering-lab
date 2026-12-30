import { describe, expect, test } from "vitest";
import { explainQuantity } from "./format.ts";
import { toQuote } from "./market.ts";
import { checkForm, isTriggered, parsePrice, parseQuantity, type OrderForm } from "./orders.ts";

const quote = { bid: 99, ask: 101 };
const form: OrderForm = {
  stock: { symbol: "A1", name: "A", price: 100 },
  side: "buy",
  type: "market",
  quantity: "10",
  price: "",
  confirmed: false,
};

test("reads decimals with a point or a comma, and no thousands separators", () => {
  expect(["100", " 7 ", "1.5", "1,5", "0,0001", "1,000"].map(parseQuantity)).toEqual([100, 7, 1.5, 1.5, 0.0001, 1]);
  expect(["1.00001", "1,000.5", "1.", ".5", "0", "0.0", "-1", "1000000.5", ""].map(parseQuantity)).toEqual(
    Array(9).fill(undefined),
  );
  expect(["101.5", "101,50", "1,000", "0", "x"].map(parsePrice)).toEqual([101.5, 101.5, undefined, undefined, undefined]);
});

test("says how a quantity with decimals was read", () => {
  expect(["100", "1,5", "1,000", "2.500", "0,125", "1,00001"].map(explainQuantity)).toEqual([
    "",
    "Read as 1.5 shares.",
    "Read as 1 share. For thousands, type 1000.",
    "Read as 2.5 shares. For thousands, type 2500.",
    "Read as 0.125 shares.",
    "",
  ]);
});

test("the spread is never zero", () => {
  expect(toQuote(1)).toEqual({ bid: 0.99, ask: 1.01 });
});

describe("checkForm", () => {
  test("asks for everything that is missing at once", () => {
    const { errors } = checkForm({ ...form, stock: undefined, side: undefined, quantity: "" }, undefined);
    expect(Object.keys(errors!)).toEqual(["stock", "side", "quantity"]);
  });

  test("ignores a price left over from another order type", () => {
    expect(checkForm({ ...form, price: "50" }, quote).order).not.toHaveProperty("price");
  });

  test.each([
    ["buy", "101", false],
    ["buy", "102", true],
    ["sell", "99", false],
    ["sell", "98", true],
  ] as const)("a stop to %s at %s is valid: %s", (side, price, valid) => {
    expect(checkForm({ ...form, side, type: "stop", price }, quote).order !== undefined).toBe(valid);
  });
});

test.each([
  ["buy", "limit", 100, false],
  ["buy", "limit", 101, true],
  ["sell", "limit", 100, false],
  ["sell", "limit", 99, true],
  ["buy", "stop", 102, false],
  ["buy", "stop", 101, true],
  ["sell", "stop", 98, false],
  ["sell", "stop", 99, true],
] as const)("%s %s at %i is filled at 99/101: %s", (side, type, price, filled) => {
  expect(isTriggered({ side, type, price }, quote)).toBe(filled);
});
