import { startSession } from "@lab/perf-kit";
import "@lab/ui/base.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./styles.css";

const { recorder, visit } = startSession({ app: "06-trading-ticket", marks: ["commit:ticket"] });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App recorder={recorder} visit={visit} />
  </StrictMode>,
);
