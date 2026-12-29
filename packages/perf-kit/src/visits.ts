import { addSample, createHistogram, type Histogram } from "./histogram.ts";

const KEY_PREFIX = "lab-visit:";
const MAX_VISITS = 50;
const MAX_SLOW_FRAMES = 5;
const SAVE_EVERY_MS = 2_000;

/** Recorded in every case. Each case adds its own marks. */
const COMMON_METRICS = ["frame", "long-task", "long-animation-frame", "interaction"];

export type VitalName = "LCP" | "INP" | "CLS";

export interface SlowFrame {
  variant: string;
  durationMs: number;
  /** What started the slowest script of the frame, such as `BUTTON.onclick`. */
  invoker: string;
  /** File and function of that script. Empty when the browser does not know. */
  source: string;
}

/** What one page load measured. It holds no text typed and nothing about the person. */
export interface Visit {
  id: string;
  app: string;
  startedAt: number;
  updatedAt: number;
  vitals: Partial<Record<VitalName, number>>;
  /** Durations by variant (the settings being measured) and metric. */
  runs: Record<string, Record<string, Histogram>>;
  slowFrames: SlowFrame[];
}

export interface VisitCollector {
  /** Starts counting samples towards a variant. Before that, only vitals are kept. */
  start(variant: string): void;
  stop(): void;
  add(metric: string, ms: number): void;
  addSlowFrame(frame: Omit<SlowFrame, "variant">): void;
  setVital(name: VitalName, value: number): void;
  save(): void;
}

export interface VisitOptions {
  /** Folder name of the case. */
  app: string;
  /** Metrics of this case to keep, in ms. */
  marks: readonly string[];
}

export function createVisitCollector({ app, marks }: VisitOptions, storage: Storage): VisitCollector {
  const kept = new Set([...COMMON_METRICS, ...marks]);
  const now = Date.now();
  const visit: Visit = {
    id: crypto.randomUUID(),
    app,
    startedAt: now,
    updatedAt: now,
    vitals: {},
    runs: {},
    slowFrames: [],
  };
  let variant: string | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  let changed = false;

  function save() {
    if (!changed) return;
    changed = false;
    visit.updatedAt = Date.now();
    saveVisit(visit, storage);
  }

  return {
    start(name) {
      variant = name;
      clearInterval(timer);
      timer = setInterval(save, SAVE_EVERY_MS);
    },
    stop() {
      variant = undefined;
      clearInterval(timer);
      save();
    },
    add(metric, ms) {
      if (variant === undefined || !kept.has(metric)) return;
      const run = (visit.runs[variant] ??= {});
      addSample((run[metric] ??= createHistogram()), ms);
      changed = true;
    },
    addSlowFrame(frame) {
      if (variant === undefined) return;
      visit.slowFrames.push({ variant, ...frame });
      visit.slowFrames.sort((a, b) => b.durationMs - a.durationMs);
      visit.slowFrames.length = Math.min(visit.slowFrames.length, MAX_SLOW_FRAMES);
      changed = true;
    },
    setVital(name, value) {
      visit.vitals[name] = value;
      changed = true;
      // Vitals arrive when the page is about to close, so there is no later.
      save();
    },
    save,
  };
}

function visitKeys(storage: Storage): string[] {
  return Array.from({ length: storage.length }, (_, index) => storage.key(index)!).filter((key) =>
    key.startsWith(KEY_PREFIX),
  );
}

/** Measuring must never break the page, so a full or blocked storage loses the visit. */
function saveVisit(visit: Visit, storage: Storage): void {
  const key = KEY_PREFIX + visit.id;
  try {
    const isNew = storage.getItem(key) === null;
    storage.setItem(key, JSON.stringify(visit));
    if (isNew) {
      for (const old of readVisits(storage).slice(MAX_VISITS)) storage.removeItem(KEY_PREFIX + old.id);
    }
  } catch {}
}

/** Saved visits, newest first. */
export function readVisits(storage: Storage): Visit[] {
  return visitKeys(storage)
    .flatMap((key) => {
      try {
        return [JSON.parse(storage.getItem(key)!) as Visit];
      } catch {
        return [];
      }
    })
    .sort((a, b) => b.startedAt - a.startedAt);
}

export function clearVisits(storage: Storage): void {
  for (const key of visitKeys(storage)) storage.removeItem(key);
}
