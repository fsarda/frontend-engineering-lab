import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * Shared Vite config. Every app builds into one `dist/` folder, so the whole
 * site is published to GitHub Pages at once.
 *
 * @param outDir Folder inside `dist/`. The home page uses "" (the site root).
 */
export function labConfig(outDir: string) {
  return defineConfig({
    // Relative URLs work under any repository name or subfolder.
    base: "./",
    plugins: [react()],
    resolve: {
      alias: {
        // React turns <Profiler> off in regular production builds. The
        // profiling build keeps it on, so commits can be measured in
        // optimized code instead of in development mode.
        "react-dom/client": "react-dom/profiling",
      },
    },
    build: {
      outDir: fileURLToPath(new URL(`./dist/${outDir}`, import.meta.url)),
      // Apps share `dist/`; the root build script clears it once.
      emptyOutDir: false,
    },
  });
}
