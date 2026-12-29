import { startSession } from "@lab/perf-kit";
import "@lab/ui/base.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./styles.css";

const { recorder, visit } = startSession({ app: "01-stream-bursts", marks: ["commit:board", "data-to-dom"] });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App recorder={recorder} visit={visit} />
  </StrictMode>,
);
