import { MIN_INTERACTION_MS, type PerfReport, type Recorder, type VisitCollector } from "@lab/perf-kit";
import { useVisitRun } from "@lab/perf-kit/react";
import { Choice, LiveResults } from "@lab/ui";
import { Suspense, useEffect, useState } from "react";
import { Results } from "./Results.tsx";
import { createSearchApi } from "./searchApi.ts";
import { SearchMonitor } from "./SearchMonitor.ts";
import { useAbortSearch } from "./versions/useAbortSearch.ts";
import { useDeferredSearch } from "./versions/useDeferredSearch.ts";
import { useEffectSearch } from "./versions/useEffectSearch.ts";
import { useRxSearch, useRxTransitionSearch } from "./versions/useRxSearch.ts";
import { useTransitionSearch } from "./versions/useTransitionSearch.ts";

const SOURCE_URL = "https://github.com/fsarda/frontend-engineering-lab/tree/main/apps/04-async-races";

const VERSIONS = {
  effect: { label: "Naive effect", useSearch: useEffectSearch },
  abort: { label: "Effect with abort", useSearch: useAbortSearch },
  transition: { label: "useTransition", useSearch: useTransitionSearch },
  deferred: { label: "useDeferredValue", useSearch: useDeferredSearch },
  rxjs: { label: "RxJS", useSearch: useRxSearch },
  "rxjs-transition": { label: "RxJS and transition", useSearch: useRxTransitionSearch },
};
type Version = keyof typeof VERSIONS;
const VERSION_OPTIONS = (Object.keys(VERSIONS) as Version[]).map((value) => ({ value, label: VERSIONS[value].label }));

const FAILURES = [
  { value: 0, label: "Always works" },
  { value: 4, label: "Fails 1 in 4 times" },
] as const;

const results = ({ metrics }: PerfReport) => ({
  "Requests sent": String(metrics.request?.count ?? 0),
  "Requests cancelled": String(metrics.cancelled?.count ?? 0),
  "Old results over new": String(metrics["out-of-order"]?.count ?? 0),
  "Slowest key press": metrics.interaction ? `${metrics.interaction.max} ms` : `< ${MIN_INTERACTION_MS} ms`,
});

export function App({ recorder, visit }: { recorder: Recorder; visit: VisitCollector }) {
  const [version, setVersion] = useState<Version>("effect");
  const [failEvery, setFailEvery] = useState<number>(0);
  // A new key starts an empty search, with new results, whenever a setting changes.
  const run = `${version}-${failEvery}`;
  useVisitRun(visit, VERSIONS[version].label, true);

  return (
    <main>
      <p>
        <a href="../">All cases</a>
      </p>
      <h1>Async races</h1>
      <p>
        A search box where short queries take longer to answer than long ones. Type “copper” without stopping: in the
        naive version, the results for “c” arrive last and replace the right ones.{" "}
        <a href={SOURCE_URL}>How it works, and results</a>
      </p>

      <div className="controls">
        <Choice label="Version" value={version} options={VERSION_OPTIONS} onChange={setVersion} />
        <Choice label="Search service" value={failEvery} options={FAILURES} onChange={setFailEvery} />
      </div>

      <SearchBox key={run} version={version} failEvery={failEvery} recorder={recorder} />
    </main>
  );
}

interface SearchBoxProps {
  version: Version;
  failEvery: number;
  recorder: Recorder;
}

function SearchBox({ version, failEvery, recorder }: SearchBoxProps) {
  const [text, setText] = useState("");
  const [search] = useState(() => createSearchApi({ recorder, failEvery }));
  const [monitor] = useState(() => new SearchMonitor(recorder));
  useEffect(() => () => monitor.stop(), [monitor]);

  return (
    <>
      <LiveResults recorder={recorder} running results={results} />

      <h2>Search</h2>
      <label className="search">
        Company
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(event) => {
            monitor.typed(event.target.value.trim());
            setText(event.target.value);
          }}
        />
      </label>
      <Suspense>
        <Results query={text.trim()} search={search} monitor={monitor} useSearch={VERSIONS[version].useSearch} />
      </Suspense>
    </>
  );
}
