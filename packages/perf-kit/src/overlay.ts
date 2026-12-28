export interface Overlay {
  setFps(fps: number): void;
  remove(): void;
}

/**
 * Small FPS counter in the corner of the page. It is plain DOM on purpose: a
 * React overlay would add its own commits to the ones being measured.
 */
export function mountOverlay(): Overlay {
  const element = document.createElement("div");
  element.setAttribute("aria-hidden", "true");
  element.style.cssText =
    "position:fixed;border:1px solid #666;right:12px;bottom:12px;z-index:9999;padding:6px 10px;border-radius:6px;" +
    "background:#111;color:#fff;font:600 14px/1.2 ui-monospace,monospace;pointer-events:none";
  element.textContent = "– FPS";
  document.body.append(element);

  return {
    setFps(fps) {
      element.textContent = `${Math.round(fps)} FPS`;
    },
    remove() {
      element.remove();
    },
  };
}
