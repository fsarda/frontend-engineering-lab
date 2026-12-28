import type { Page } from "playwright";

export interface Scenario {
  name: string;
  /** Path of the built app inside `dist/`. */
  path: string;
  /** Puts the page in the state to measure. */
  setup(page: Page): Promise<void>;
  /** Metrics that must be present, so a broken page fails instead of reporting nothing. */
  expects: string[];
}

export const scenarios: Scenario[] = [
  {
    name: "toolkit-check",
    path: "/",
    async setup(page) {
      await page.getByLabel("Messages per second").selectOption("10000");
      await page.getByRole("button", { name: "Start feed" }).click();
      await page.getByRole("button", { name: "Block for 300 ms" }).click();
    },
    expects: ["fps", "long-task", "commit:toolkit-check"],
  },
];
