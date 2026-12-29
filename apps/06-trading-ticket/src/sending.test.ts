import { createRecorder } from "@lab/perf-kit";
import { BehaviorSubject, Subject } from "rxjs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Quote } from "./market.ts";
import { OrderService, type Behavior } from "./orderService.ts";
import type { Order } from "./orders.ts";
import { PRICE_REFRESH_MS, QuoteStore } from "./QuoteStore.ts";
import { sendOrders, type SendState } from "./sendOrders.ts";

const stock = { symbol: "A1", name: "A", price: 100 };
const market: Order = { id: "1", stock, side: "buy", type: "market", quantity: 10, expectedPrice: 100 };

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function setUp(behavior: Behavior = "normal") {
  const quotes = new BehaviorSubject<Quote>({ bid: 99.9, ask: 100 });
  const service = new OrderService(
    {
      quotes: () => quotes,
      moveAgainst: (_stock, _side, fraction) => quotes.next({ bid: 99.9, ask: 100 * (1 + fraction) }),
    },
    createRecorder(),
    behavior,
  );
  const orders = new Subject<Order>();
  const states: SendState[] = [];
  orders.pipe(sendOrders((order) => service.place(order))).subscribe((state) => states.push(state));
  return { quotes, service, orders, statuses: () => states.map(({ status }) => status) };
}

test("a double click places one order", async () => {
  const { orders, service, statuses } = setUp();
  orders.next(market);
  orders.next({ ...market, id: "2" });
  await vi.advanceTimersByTimeAsync(1_000);
  expect(statuses()).toEqual(["sending", "placed"]);
  expect(service.orders()).toMatchObject([{ id: "1", status: "filled", fillPrice: 100 }]);
});

test("does not place an order when the price got worse, and places the next one", async () => {
  const { orders, service, statuses } = setUp("price-moves");
  orders.next(market);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(statuses()).toEqual(["sending", "price-moved"]);
  expect(service.orders()).toEqual([]);

  orders.next({ ...market, id: "2", expectedPrice: 100.5 });
  await vi.advanceTimersByTimeAsync(1_000);
  expect(service.orders()).toMatchObject([{ id: "2", fillPrice: expect.closeTo(100.5) }]);
});

test("without an answer, sending the same order again does not place it twice", async () => {
  const { orders, service, statuses } = setUp("no-answer");
  orders.next(market);
  await vi.advanceTimersByTimeAsync(5_000);
  expect(statuses()).toEqual(["sending", "unknown"]);

  orders.next(market);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(statuses().at(-1)).toBe("placed");
  expect(service.orders()).toHaveLength(1);
});

test("a limit order waits for its price, and a cancelled one never fills", async () => {
  const { quotes, service } = setUp();
  const limit: Order = { id: "1", stock, side: "buy", type: "limit", quantity: 1, price: 98 };
  for (const id of ["1", "2"]) void service.place({ ...limit, id });
  await vi.advanceTimersByTimeAsync(1_000);
  service.cancel("2");
  quotes.next({ bid: 97, ask: 97.5 });
  expect(service.orders().map(({ id, status, fillPrice }) => [id, status, fillPrice])).toEqual([
    ["2", "cancelled", undefined],
    ["1", "filled", 97.5],
  ]);
  expect(quotes.observed).toBe(false);
});

test("shows prices at a readable rate, and always the last one", () => {
  const quotes = new Subject<Quote>();
  const store = new QuoteStore();
  const shown: (number | undefined)[] = [];
  store.subscribe(() => shown.push(store.get()?.ask));
  store.follow(quotes);
  for (let ask = 1; ask <= 50; ask += 1) quotes.next({ bid: 0, ask });
  vi.advanceTimersByTime(1_000);
  expect(shown).toEqual([1, 50]);
});

test("keeps each price on screen for the whole interval while others arrive", () => {
  const quotes = new Subject<Quote>();
  const store = new QuoteStore();
  const changes: number[] = [];
  store.subscribe(() => changes.push(Date.now()));
  store.follow(quotes);
  for (let ask = 1; ask <= 500; ask += 1) {
    quotes.next({ bid: 0, ask });
    vi.advanceTimersByTime(10);
  }
  const gaps = changes.slice(1).map((time, index) => time - changes[index]!);
  expect(gaps.length).toBeGreaterThan(5);
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(PRICE_REFRESH_MS);
});
