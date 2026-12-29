import type { Visit } from "@lab/perf-kit";
import { useState, type FormEvent } from "react";
import { sendVisits } from "./otlp.ts";

export function Export({ visits }: { visits: readonly Visit[] }) {
  const [endpoint, setEndpoint] = useState("http://localhost:4318");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    setSending(true);
    setMessage("");
    try {
      await sendVisits(visits, endpoint);
      setMessage(`Sent ${visits.length} ${visits.length === 1 ? "visit" : "visits"}.`);
    } catch (error) {
      // The browser hides the reason when it cannot connect or CORS blocks the call.
      setMessage(
        error instanceof TypeError
          ? "Could not reach the collector. Check that it is running and that it accepts requests from this page."
          : (error as Error).message,
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <section aria-labelledby="export">
      <h2 id="export">Send to OpenTelemetry</h2>
      <p>
        Sends the visits to an OpenTelemetry collector, only when you press the button. The case's README has one with a
        Grafana dashboard to run on your computer.
      </p>
      <form className="controls" onSubmit={send}>
        <label>
          Collector address{" "}
          <input type="text" inputMode="url" value={endpoint} onChange={(event) => setEndpoint(event.target.value)} />
        </label>
        <button type="submit" disabled={sending || visits.length === 0}>
          {sending ? "Sending…" : "Send visits"}
        </button>
      </form>
      <p role="status">{message}</p>
    </section>
  );
}
