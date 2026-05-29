/**
 * Mapbox GL must load its parser worker from a stable URL. Next.js production
 * bundles break the default worker path; serve the CSP worker from /public.
 * Import this module before creating any Map instance.
 */
import mapboxgl from "mapbox-gl";

if (typeof window !== "undefined") {
  mapboxgl.workerUrl = `${window.location.origin}/mapbox-gl-csp-worker.js`;
}

export { mapboxgl };
