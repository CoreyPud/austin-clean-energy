import mapboxgl from "mapbox-gl";

const MESSAGE = "The map can't be shown in this browser. The rest of this page still works.";

/**
 * Creates a Mapbox map, or returns null and shows a notice in the container when the browser
 * cannot start WebGL. An uncaught throw inside an effect would unmount the whole app.
 */
export function createMap(options: mapboxgl.MapOptions): mapboxgl.Map | null {
  try {
    return new mapboxgl.Map(options);
  } catch (error) {
    console.error("Map could not start:", error);
    const el = typeof options.container === "string" ? document.getElementById(options.container) : options.container;
    if (el && !el.querySelector("[data-map-unavailable]")) {
      const note = document.createElement("div");
      note.setAttribute("data-map-unavailable", "");
      note.setAttribute("role", "status");
      note.textContent = MESSAGE;
      note.style.cssText =
        "display:flex;align-items:center;justify-content:center;height:100%;min-height:8rem;padding:1rem;text-align:center;font-size:0.875rem;color:hsl(var(--muted-foreground));background:hsl(var(--muted));";
      el.appendChild(note);
    }
    return null;
  }
}
