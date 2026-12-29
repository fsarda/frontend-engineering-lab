import type { Recorder } from "@lab/perf-kit";
import { CommitProfiler } from "@lab/perf-kit/react";
import { cases } from "./cases.ts";
import { ToolkitCheck } from "./ToolkitCheck.tsx";

const SOURCE_URL = "https://github.com/fsarda/frontend-engineering-lab";

export function App({ recorder }: { recorder: Recorder }) {
  return (
    <main>
      <header>
        <h1>Frontend engineering lab</h1>
        <p>
          Common frontend performance problems, each solved twice, naive and optimized, and measured with the same
          tools. <a href={SOURCE_URL}>Source on GitHub</a>
        </p>
      </header>

      <section aria-labelledby="cases">
        <h2 id="cases">Cases</h2>
        <ol className="cases">
          {cases.map(({ slug, title, problem, ready }) => (
            <li key={slug} className="case">
              <h3>{ready ? <a href={`./${slug}/`}>{title}</a> : title}</h3>
              <p>{problem}</p>
              {!ready && <p className="status">Planned</p>}
            </li>
          ))}
        </ol>
      </section>

      <CommitProfiler id="toolkit-check" recorder={recorder}>
        <ToolkitCheck recorder={recorder} />
      </CommitProfiler>
    </main>
  );
}
