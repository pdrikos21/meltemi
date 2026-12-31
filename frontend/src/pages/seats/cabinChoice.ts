export type View = "2D" | "3D";

const STORAGE_KEY = "meltemi.cabin";

/** Whether the graphics card can draw the cabin. A browser that would do it with the processor alone says no. */
export function canDraw3D(): boolean {
  if (typeof WebGL2RenderingContext === "undefined") return false;
  const context = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  // A page may keep only a few of these open
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return context !== null;
}

/** The earlier choice of the person. Without one, a wide screen starts in 3D and a phone with the flat map. */
export function preferredView(): View {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "2D" || saved === "3D") return saved;
  } catch {
    // The browser does not let us read it
  }
  return window.matchMedia?.("(min-width: 64rem)").matches ? "3D" : "2D";
}

export function chooseView(view: View) {
  try {
    localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // Without storage, the choice lasts until the page closes
  }
}
