import { memo, useLayoutEffect } from "react";
import type { Company } from "@lab/data-sim";
import type { SearchMonitor } from "./SearchMonitor.ts";
import type { Search, SearchResults } from "./searchApi.ts";

interface Props {
  query: string;
  search: Search;
  monitor: SearchMonitor;
  /** The version to use. It must not change while this is mounted. */
  useSearch(query: string, search: Search): SearchResults;
}

export function Results({ query, search, monitor, useSearch }: Props) {
  const results = useSearch(query, search);

  useLayoutEffect(() => monitor.shown(results.query), [monitor, results]);

  const { companies, error } = results;
  const matches = results.query === query;

  return (
    <>
      <p role="status" className={matches ? undefined : "mismatch"}>
        {results.query === ""
          ? "No search yet."
          : error
            ? `The search for “${results.query}” failed: ${error}`
            : `${companies.length.toLocaleString("en")} results for “${results.query}”`}
        {!matches && query !== "" && `, but you typed “${query}”`}
      </p>
      <ResultList companies={companies} query={results.query} />
    </>
  );
}

/** Memoized in every version, so typing only renders the list when the results change. */
const ResultList = memo(function ResultList({ companies, query }: { companies: readonly Company[]; query: string }) {
  return (
    <ul className="companies">
      {companies.map(({ id, name }) => (
        <li key={id}>
          <Highlight text={name} match={query} />
        </li>
      ))}
    </ul>
  );
});

function Highlight({ text, match }: { text: string; match: string }) {
  const start = text.toLowerCase().indexOf(match.toLowerCase());
  if (start < 0) return text;
  const end = start + match.length;
  return (
    <>
      {text.slice(0, start)}
      <mark>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}
