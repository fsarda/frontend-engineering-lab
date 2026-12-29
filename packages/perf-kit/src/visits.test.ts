// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sampleCount } from "./histogram.ts";
import { clearVisits, createVisitCollector, readVisits } from "./visits.ts";

const options = { app: "case", marks: ["commit:board"] };

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

describe("visits", () => {
  it("separates samples by variant, and ignores those outside a run", () => {
    const visit = createVisitCollector(options, localStorage);
    visit.add("frame", 16);
    visit.start("naive");
    visit.add("frame", 100);
    visit.start("optimized");
    visit.add("frame", 16);
    visit.add("frame", 17);
    visit.stop();

    const { runs } = readVisits(localStorage)[0]!;
    expect(sampleCount(runs.naive!.frame!)).toBe(1);
    expect(sampleCount(runs.optimized!.frame!)).toBe(2);
  });

  it("keeps the marks of the case and drops other metrics", () => {
    const visit = createVisitCollector(options, localStorage);
    visit.start("naive");
    visit.add("commit:board", 3);
    visit.add("rows-rendered", 300);
    visit.stop();
    expect(Object.keys(readVisits(localStorage)[0]!.runs.naive!)).toEqual(["commit:board"]);
  });

  it("keeps the last value of a vital, which browsers can report again", () => {
    const visit = createVisitCollector(options, localStorage);
    visit.setVital("INP", 40);
    visit.setVital("INP", 250);
    expect(readVisits(localStorage)[0]!.vitals).toEqual({ INP: 250 });
  });

  it("saves while running, for a panel open in another window", () => {
    const visit = createVisitCollector(options, localStorage);
    visit.start("naive");
    visit.add("frame", 16);
    expect(readVisits(localStorage)).toHaveLength(0);
    vi.advanceTimersByTime(2_000);
    expect(readVisits(localStorage)).toHaveLength(1);
  });

  it("keeps the 50 newest visits", () => {
    for (let index = 0; index < 52; index += 1) {
      vi.advanceTimersByTime(1);
      createVisitCollector({ ...options, app: `case-${index}` }, localStorage).setVital("LCP", 1);
    }
    const apps = readVisits(localStorage).map(({ app }) => app);
    expect(apps).toHaveLength(50);
    expect(apps[0]).toBe("case-51");
    expect(apps).not.toContain("case-1");
  });

  it("does not throw when storage is full", () => {
    const full = { getItem: () => null, setItem: () => { throw new Error("full"); } } as unknown as Storage;
    expect(() => createVisitCollector(options, full).setVital("LCP", 1)).not.toThrow();
  });

  it("deletes only its own data", () => {
    localStorage.setItem("other", "1");
    createVisitCollector(options, localStorage).setVital("LCP", 1);
    clearVisits(localStorage);
    expect(readVisits(localStorage)).toEqual([]);
    expect(localStorage.getItem("other")).toBe("1");
  });
});
