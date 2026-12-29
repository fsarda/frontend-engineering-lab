import { startSession } from "@lab/perf-kit";
import "@lab/ui/base.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./styles.css";

// No options: this page does not save itself as a visit.
const { recorder } = startSession();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App recorder={recorder} />
  </StrictMode>,
);
