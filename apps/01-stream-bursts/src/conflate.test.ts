import { map } from "rxjs";
import { TestScheduler } from "rxjs/testing";
import { expect, test } from "vitest";
import { conflateByKey } from "./conflate.ts";

/** "a1" is a value for key "a". Each emission is shown as its values, joined. */
const values = { a: "a1", b: "b1", c: "a2" };
const conflated = conflateByKey((value: string) => value[0]);

function run(assertions: Parameters<TestScheduler["run"]>[0]) {
  new TestScheduler((actual, expected) => expect(actual).toEqual(expected)).run(assertions);
}

test("emits once per frame with the latest value for each key", () => {
  run(({ animate, hot, expectObservable }) => {
    animate("           -----x----x");
    const source = hot("-abc---b---", values);
    const result = source.pipe(conflated, map((changed) => [...changed.values()].join()));
    expectObservable(result).toBe("-----x----y", { x: "a2,b1", y: "b1" });
  });
});

test("does not emit on frames without messages", () => {
  run(({ animate, hot, expectObservable }) => {
    animate("           --x--x--x");
    const source = hot("-a-------", values);
    expectObservable(source.pipe(conflated, map(({ size }) => size))).toBe("--x", { x: 1 });
  });
});

test("delivers the last values when the source completes", () => {
  run(({ animate, hot, expectObservable }) => {
    animate("           -----x");
    const source = hot("-ab|", values);
    expectObservable(source.pipe(conflated, map(({ size }) => size))).toBe("-----(x|)", { x: 2 });
  });
});
