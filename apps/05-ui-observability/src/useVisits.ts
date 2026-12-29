import { clearVisits, readVisits, type Visit } from "@lab/perf-kit";
import { useSyncExternalStore } from "react";

let visits: Visit[] = [];
const listeners = new Set<() => void>();

function refresh() {
  visits = readVisits(localStorage);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  // `storage` fires for changes made in other tabs. `pageshow` covers coming
  // back to this page with the browser's Back button.
  if (listeners.size === 0) {
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
  }
  listeners.add(listener);
  refresh();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("pageshow", refresh);
    }
  };
}

/** The visits saved in this browser, updated while other tabs measure. */
export function useVisits(): Visit[] {
  return useSyncExternalStore(subscribe, () => visits);
}

export function deleteVisits(): void {
  clearVisits(localStorage);
  refresh();
}
