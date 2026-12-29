export interface Case {
  slug: string;
  title: string;
  problem: string;
  /** True once the app is built and measured. */
  ready: boolean;
}

export const cases: Case[] = [
  {
    slug: "01-stream-bursts",
    title: "Stream bursts",
    problem: "A price stream sends thousands of messages per second and the UI freezes.",
    ready: true,
  },
  {
    slug: "02-large-grid",
    title: "Large live grid",
    problem: "A table with 10,000 rows re-renders in full on every update.",
    ready: true,
  },
  {
    slug: "03-data-formatting",
    title: "Data formatting",
    problem: "Numbers, currencies and dates are formatted thousands of times per second.",
    ready: true,
  },
  {
    slug: "04-async-races",
    title: "Async races",
    problem: "An autocomplete shows stale results and sends more requests than it needs.",
    ready: true,
  },
  {
    slug: "05-ui-observability",
    title: "UI observability",
    problem: "Nobody knows how the UI performs on real users' devices.",
    ready: true,
  },
  {
    slug: "06-trading-ticket",
    title: "Trading ticket",
    problem: "Prices change while people decide, and a slow answer can place an order twice.",
    ready: true,
  },
];
