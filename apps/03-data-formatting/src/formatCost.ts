import {
  CHANGE_OPTIONS,
  createFormatters,
  PRICE_OPTIONS,
  TIME_OPTIONS,
  VALUE_OPTIONS,
} from "./formatters.ts";

const METHODS = ["new", "toLocaleString", "cached"] as const;
export type Method = (typeof METHODS)[number];

export interface FormatCost {
  label: string;
  /** Microseconds per formatted value. */
  cost: Record<Method, number>;
}

const SAMPLES = 15;
/** Long enough for the clock, which browsers round to about 0.1 ms. */
const SAMPLE_MS = 5;

let sink = 0;

/** Median time of one `format` call, in microseconds. */
function measure(format: (value: number) => string): number {
  const samples: number[] = [];
  // The first sample warms up the code and is dropped.
  for (let sample = 0; sample <= SAMPLES; sample += 1) {
    const start = performance.now();
    let calls = 0;
    let elapsed = 0;
    while (elapsed < SAMPLE_MS) {
      // Use every result, so that the engine cannot skip the work.
      for (let i = 0; i < 20; i += 1) sink += format(1 + calls + i * 1.37).length;
      calls += 20;
      elapsed = performance.now() - start;
    }
    if (sample > 0) samples.push((elapsed * 1000) / calls);
  }
  return samples.sort((a, b) => a - b)[Math.floor(SAMPLES / 2)]!;
}

/** Compares three ways to format each kind of value. Blocks the page for a second or two. */
export function measureFormatCost(locale: string): FormatCost[] {
  const cached = createFormatters(locale);

  function numberCost(label: string, formatter: Intl.NumberFormat, options: Intl.NumberFormatOptions): FormatCost {
    return {
      label,
      cost: {
        new: measure((value) => new Intl.NumberFormat(locale, options).format(value)),
        toLocaleString: measure((value) => value.toLocaleString(locale, options)),
        cached: measure((value) => formatter.format(value)),
      },
    };
  }

  return [
    numberCost("Currency", cached.price, PRICE_OPTIONS),
    numberCost("Percent", cached.change, CHANGE_OPTIONS),
    numberCost("Compact currency", cached.value, VALUE_OPTIONS),
    {
      label: "Time",
      cost: {
        new: measure((value) => new Intl.DateTimeFormat(locale, TIME_OPTIONS).format(value * 1000)),
        toLocaleString: measure((value) => new Date(value * 1000).toLocaleTimeString(locale, TIME_OPTIONS)),
        cached: measure((value) => cached.time.format(value * 1000)),
      },
    },
  ];
}

/** Reading the sink keeps the measured work observable. */
export const formattedCharacters = () => sink;
