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
    ready: false,
  },
  {
    slug: "02-large-grid",
    title: "Large live grid",
    problem: "A table with 10,000 rows re-renders in full on every update.",
    ready: false,
  },
  {
    slug: "03-data-formatting",
    title: "Data formatting",
    problem: "Numbers, currencies and dates are formatted thousands of times per second.",
    ready: false,
  },
  {
    slug: "04-async-races",
    title: "Async races",
    problem: "An autocomplete shows stale results and sends more requests than it needs.",
    ready: false,
  },
  {
    slug: "05-ui-observability",
    title: "UI observability",
    problem: "Nobody knows how the UI performs on real users' devices.",
    ready: false,
  },
];
