import { expect, test, vi } from "vitest";
import { PriceStore } from "./PriceStore.ts";

const createStore = () =>
  new PriceStore([
    { id: "A", price: 1 },
    { id: "B", price: 2 },
  ]);

test("notifies only the listeners of the instrument that changed", () => {
  const store = createStore();
  const onA = vi.fn();
  const onB = vi.fn();
  store.subscribe("A", onA);
  store.subscribe("B", onB);

  store.update([{ id: "A", price: 5 }]);
  expect(store.get("A")).toBe(5);
  expect(onA).toHaveBeenCalledOnce();
  expect(onB).not.toHaveBeenCalled();
});

test("does not notify when the price stays the same", () => {
  const store = createStore();
  const listener = vi.fn();
  store.subscribe("A", listener);
  store.update([{ id: "A", price: 1 }]);
  expect(listener).not.toHaveBeenCalled();
});

test("applies the whole update before notifying", () => {
  const store = createStore();
  let seen: number | undefined;
  store.subscribe("A", () => {
    seen = store.get("B");
  });
  store.update([
    { id: "A", price: 5 },
    { id: "B", price: 6 },
  ]);
  expect(seen).toBe(6);
});

test("stops notifying after unsubscribing", () => {
  const store = createStore();
  const removed = vi.fn();
  const kept = vi.fn();
  const unsubscribe = store.subscribe("A", removed);
  store.subscribe("A", kept);

  unsubscribe();
  store.update([{ id: "A", price: 5 }]);
  expect(removed).not.toHaveBeenCalled();
  expect(kept).toHaveBeenCalledOnce();
});
