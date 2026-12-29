import { MIN_INTERACTION_MS, type PerfReport, type Recorder, type VisitCollector } from "@lab/perf-kit";
import { CommitProfiler, useVisitRun } from "@lab/perf-kit/react";
import { Choice, labelOf, LiveResults } from "@lab/ui";
import { useEffect, useState } from "react";
import { createMarket } from "./market.ts";
import { NaiveTicket } from "./NaiveTicket.tsx";
import { OrderList } from "./OrderList.tsx";
import { OrderService, type Behavior } from "./orderService.ts";
import { createStockSearch } from "./stocks.ts";
import { Ticket } from "./Ticket.tsx";

const SOURCE_URL = "https://github.com/fsarda/frontend-engineering-lab/tree/main/apps/06-trading-ticket";
const VERSIONS = [
  { value: "naive", label: "Naive" },
  { value: "optimized", label: "Optimized" },
] as const;
const RATES = [10, 100, 1_000].map((value) => ({ value, label: value.toLocaleString("en") }));
const BEHAVIORS = [
  { value: "normal", label: "Works" },
  { value: "price-moves", label: "Price jumps" },
  { value: "no-answer", label: "Does not answer" },
] as const;

type Version = (typeof VERSIONS)[number]["value"];
interface Settings {
  version: Version;
  messagesPerSecond: number;
  behavior: Behavior;
}

const results = ({ metrics }: PerfReport) => ({
  "A price stays on screen": metrics["price-on-screen"] ? `${metrics["price-on-screen"].median.toFixed(0)} ms` : "–",
  "React commits": (metrics["commit:ticket"]?.count ?? 0).toLocaleString("en"),
  "Slowest key press": metrics.interaction ? `${metrics.interaction.max} ms` : `< ${MIN_INTERACTION_MS} ms`,
  "Orders placed": String(metrics["order-placed"]?.count ?? 0),
});

export function App({ recorder, visit }: { recorder: Recorder; visit: VisitCollector }) {
  const [version, setVersion] = useState<Version>("optimized");
  const [messagesPerSecond, setMessagesPerSecond] = useState(100);
  const [behavior, setBehavior] = useState<Behavior>("normal");
  useVisitRun(visit, `${labelOf(VERSIONS, version)}, ${labelOf(RATES, messagesPerSecond)} prices/s`, true);

  return (
    <main>
      <p>
        <a href="../">All cases</a>
      </p>
      <h1>Trading ticket</h1>
      <p>
        An order ticket with live prices. The stocks, the prices and the broker are simulated, and no order leaves this
        page. <a href={SOURCE_URL}>How it works, and results</a>
      </p>
      <p>
        Search for “copper” and send an order. Then try the naive version: its prices change too fast to read, and when
        the broker does not answer, it can place an order twice.
      </p>

      <div className="controls">
        <Choice label="Version" value={version} options={VERSIONS} onChange={setVersion} />
        <Choice
          label="Prices per second"
          value={messagesPerSecond}
          options={RATES}
          onChange={setMessagesPerSecond}
        />
        <Choice label="Broker" value={behavior} options={BEHAVIORS} onChange={setBehavior} />
      </div>

      {/* A new key starts an empty ticket, with new results, whenever a setting changes. */}
      <Desk
        key={`${version}-${messagesPerSecond}-${behavior}`}
        version={version}
        messagesPerSecond={messagesPerSecond}
        behavior={behavior}
        recorder={recorder}
      />
    </main>
  );
}

function Desk({ version, messagesPerSecond, behavior, recorder }: Settings & { recorder: Recorder }) {
  const [market] = useState(() => createMarket(messagesPerSecond));
  const [service] = useState(() => new OrderService(market, recorder, behavior));
  const [search] = useState(() => createStockSearch(recorder));
  useEffect(() => () => service.stop(), [service]);
  const VersionTicket = version === "naive" ? NaiveTicket : Ticket;

  return (
    <>
      <h2>Ticket</h2>
      <CommitProfiler id="ticket" recorder={recorder}>
        <VersionTicket market={market} service={service} search={search} recorder={recorder} />
      </CommitProfiler>
      <OrderList service={service} />
      <LiveResults recorder={recorder} running results={results} />
    </>
  );
}
