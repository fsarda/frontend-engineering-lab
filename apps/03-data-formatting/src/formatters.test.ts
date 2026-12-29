import { expect, test } from "vitest";
import { createFormatters, formatQuote, getFormatters, type Quote } from "./formatters.ts";

const quote: Quote = {
  id: "SYM1",
  open: 1_000,
  price: 1_234.5,
  quantity: 2_000,
  updatedAt: new Date(2026, 0, 2, 15, 4, 5).getTime(),
};

/** Intl separates some parts with non-breaking spaces. */
const plainSpaces = (text: string) => text.replace(/\s/g, " ");

test.each([
  ["en-US", { price: "€1,234.50", change: "+23.45%", value: "€2.5M", updatedAt: "3:04:05 PM" }],
  ["es-ES", { price: "1234,50 €", change: "+23,45 %", value: "2,5 M €", updatedAt: "15:04:05" }],
])("formats a quote for %s", (locale, expected) => {
  const { id: _id, ...formatted } = formatQuote(quote, createFormatters(locale));
  expect(Object.fromEntries(Object.entries(formatted).map(([key, text]) => [key, plainSpaces(text)]))).toEqual(expected);
});

test("shows no sign when the price has not changed", () => {
  expect(formatQuote({ ...quote, price: quote.open }, createFormatters("en-US")).change).toBe("0.00%");
});

test("reuses formatters for the same locale only", () => {
  expect(getFormatters("en-US")).toBe(getFormatters("en-US"));
  expect(getFormatters("en-US")).not.toBe(getFormatters("es-ES"));
});
