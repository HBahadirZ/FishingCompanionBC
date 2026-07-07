"use client";

import "@/lib/mapbox-client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Map, {
  Layer,
  Source,
  NavigationControl,
  type MapMouseEvent,
  type MapRef,
} from "react-map-gl/mapbox";
import { motion } from "framer-motion";
import { Locate } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import {
  MAP_REGION_STORAGE_KEY,
  useMapRegion,
} from "@/lib/context/MapRegionContext";
import { useUserPreferences } from "@/lib/context/UserPreferencesContext";
import { BC_DEFAULT_ZOOM } from "@/lib/constants/regions";
import { WaterBodySheet } from "@/components/map/WaterBodySheet";
import {
  enrichFromPointIndex,
  findWaterAtPoint,
  normalizePolygonCollection,
  normalizeWaterProperties,
} from "@/lib/map/water-pick";
import type { StockingEvent } from "@/lib/types";
import type { FeatureCollection } from "geojson";
import "mapbox-gl/dist/mapbox-gl.css";

const ZONE_COLORS: Record<string, string> = {
  general: "#22c55e",
  special: "#3b82f6",
  "no-kill": "#f59e0b",
  closed: "#ef4444",
};

const EMPTY_FC: FeatureCollection = { type: "FeatureCollection", features: [] };

const LOCATE_ZOOM = 10;

const GEO_OPTIONS: PositionOptions = {
  timeout: 2500,
  maximumAge: 300_000,
};

const WATERS_POLYGON_LAYERS = [
  "waters-fill",
  "waters-line",
  "waters-line-hit",
] as const;

function existingPolygonLayers(map: {
  getLayer: (id: string) => unknown;
}): string[] {
  return WATERS_POLYGON_LAYERS.filter((id) => map.getLayer(id));
}

export interface MapFocus {
  lat: number;
  lng: number;
  label?: string;
}

interface FishingMapProps {
  stocking: StockingEvent[];
  mapFocus?: MapFocus | null;
}

function bboxFromMap(map: {
  getBounds: () => {
    getWest: () => number;
    getSouth: () => number;
    getEast: () => number;
    getNorth: () => number;
  } | null;
}): string | null {
  const b = map.getBounds();
  if (!b) return null;
  return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()].join(",");
}

export function FishingMap({ stocking, mapFocus }: FishingMapProps) {
  const mapRef = useRef<MapRef>(null);
  const { center, zoom, setRegion } = useMapRegion();
  const { showLastStockedOnMap, waterDisplayMode } = useUserPreferences();
  const [showRegulations, setShowRegulations] = useState(false);
  const [waterPoints, setWaterPoints] = useState<FeatureCollection | null>(null);
  const [waterPolygons, setWaterPolygons] = useState<FeatureCollection>(EMPTY_FC);
  const [zones, setZones] = useState<FeatureCollection | null>(null);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const [mapLoadError, setMapLoadError] = useState<string | null>(null);
  const polygonFetchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoLocatedRef = useRef(false);

  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const focusKey = mapFocus
    ? `${mapFocus.lat},${mapFocus.lng},${mapFocus.label ?? ""}`
    : null;

  const applyMapFocus = useCallback(() => {
    if (!mapFocus) return false;
    const map = mapRef.current?.getMap();
    if (!map) return false;
    map.flyTo({
      center: [mapFocus.lng, mapFocus.lat],
      zoom: 12,
      duration: 1200,
      essential: true,
    });
    setRegion({
      center: [mapFocus.lng, mapFocus.lat],
      zoom: 12,
      regionLabel: mapFocus.label,
    });
    return true;
  }, [mapFocus, setRegion]);

  const selectWaterFromFocus = useCallback(() => {
    if (!mapFocus?.label || !waterPoints) return;
    const target = mapFocus.label.toLowerCase();
    const match = waterPoints.features.find((f) => {
      const name = String(f.properties?.name ?? "").toLowerCase();
      const guidePrefix = target.split("(")[0]?.trim() ?? target;
      return (
        name === target ||
        name === guidePrefix ||
        target.includes(name) ||
        name.includes(guidePrefix)
      );
    });
    if (!match?.properties) return;
    const props = normalizeWaterProperties(
      (match.properties ?? {}) as Record<string, unknown>,
    );
    const geom = match.geometry;
    const coords =
      geom?.type === "Point" ? (geom.coordinates as [number, number]) : null;
    setSelected({
      ...enrichFromPointIndex(props, waterPoints),
      lat: props.lat ?? coords?.[1],
      lng: props.lng ?? coords?.[0],
    });
  }, [mapFocus, waterPoints]);

  useEffect(() => {
    if (!mapFocus) return;
    if (applyMapFocus()) selectWaterFromFocus();
  }, [focusKey, mapFocus, applyMapFocus, selectWaterFromFocus]);

  useEffect(() => {
    if (!mapFocus?.label || !waterPoints) return;
    selectWaterFromFocus();
  }, [mapFocus?.label, waterPoints, selectWaterFromFocus]);

  useEffect(() => {
    fetch("/api/waters?type=points")
      .then((r) => {
        if (!r.ok) throw new Error(`waters ${r.status}`);
        return r.json();
      })
      .then(setWaterPoints)
      .catch(() => setWaterPoints(EMPTY_FC));
    fetch("/api/regulations")
      .then((r) => r.json())
      .then((fc: FeatureCollection) =>
        setZones(fc.features?.length ? fc : EMPTY_FC),
      )
      .catch(() => setZones(EMPTY_FC));
  }, []);

  const displayPoints = useMemo(() => {
    if (!waterPoints) return null;
    if (!showLastStockedOnMap) return waterPoints;
    return {
      ...waterPoints,
      features: waterPoints.features.map((f) => ({
        ...f,
        properties: { ...f.properties, stockingLayerOn: true },
      })),
    };
  }, [waterPoints, showLastStockedOnMap]);

  const loadPolygonsForView = useCallback(() => {
    if (waterDisplayMode !== "highlight") {
      setWaterPolygons(EMPTY_FC);
      return;
    }
    const map = mapRef.current?.getMap();
    if (!map || map.getZoom() < 9) {
      setWaterPolygons(EMPTY_FC);
      return;
    }
    const bbox = bboxFromMap(map);
    if (!bbox) return;
    fetch(`/api/waters?type=polygons&bbox=${bbox}&minArea=3`)
      .then((r) => (r.ok ? r.json() : EMPTY_FC))
      .then((fc: FeatureCollection) =>
        setWaterPolygons(normalizePolygonCollection(fc)),
      )
      .catch(() => setWaterPolygons(EMPTY_FC));
  }, [waterDisplayMode]);

  useEffect(() => {
    if (waterDisplayMode === "highlight") {
      loadPolygonsForView();
    } else {
      setWaterPolygons(EMPTY_FC);
    }
  }, [waterDisplayMode, loadPolygonsForView]);

  const onMoveEnd = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const c = map.getCenter();
    setRegion({
      center: [c.lng, c.lat],
      zoom: map.getZoom(),
    });
    if (polygonFetchRef.current) clearTimeout(polygonFetchRef.current);
    polygonFetchRef.current = setTimeout(loadPolygonsForView, 300);
  }, [setRegion, loadPolygonsForView]);

  const onClick = useCallback(
    (e: MapMouseEvent) => {
      const map = mapRef.current?.getMap();
      let props: Record<string, unknown> | null = null;
      let layer: string | undefined;

      if (waterDisplayMode === "highlight" && map) {
        const bbox: [[number, number], [number, number]] = [
          [e.point.x - 10, e.point.y - 10],
          [e.point.x + 10, e.point.y + 10],
        ];
        const polygonLayers = existingPolygonLayers(map);
        const rendered =
          polygonLayers.length > 0
            ? map.queryRenderedFeatures(bbox, { layers: polygonLayers })
            : [];

        if (rendered.length) {
          const feature = rendered[0];
          props = normalizeWaterProperties(
            (feature.properties ?? {}) as Record<string, unknown>,
          );
          layer = feature.layer?.id;
        } else {
          const feature = findWaterAtPoint(
            e.lngLat.lng,
            e.lngLat.lat,
            waterPolygons,
          );
          if (feature) {
            props = (feature.properties ?? {}) as Record<string, unknown>;
            layer =
              feature.properties?.waterType === "river"
                ? "waters-line"
                : "waters-fill";
          }
        }
      } else {
        const features = e.features;
        if (features?.length) {
          const feature = features[0];
          props = (feature.properties ?? {}) as Record<string, unknown>;
          layer = feature.layer?.id;
        }
      }

      if (!props) {
        setSelected(null);
        return;
      }

      setSelected({
        ...enrichFromPointIndex(props, waterPoints),
        layer,
        lat: props.lat ?? e.lngLat.lat,
        lng: props.lng ?? e.lngLat.lng,
      });
    },
    [waterDisplayMode, waterPolygons, waterPoints],
  );

  const flyToCoordinates = useCallback(
    (lng: number, lat: number) => {
      mapRef.current?.flyTo({
        center: [lng, lat],
        zoom: LOCATE_ZOOM,
        duration: 1200,
        essential: true,
      });
      setRegion({ center: [lng, lat], zoom: LOCATE_ZOOM });
    },
    [setRegion],
  );

  const tryAutoLocate = useCallback(() => {
    if (mapFocus || autoLocatedRef.current || !navigator.geolocation) return;
    try {
      if (sessionStorage.getItem(MAP_REGION_STORAGE_KEY)) return;
    } catch {
      /* ignore */
    }
    autoLocatedRef.current = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => flyToCoordinates(pos.coords.longitude, pos.coords.latitude),
      () => {},
      GEO_OPTIONS,
    );
  }, [mapFocus, flyToCoordinates]);

  const handleLocate = () => {
    navigator.geolocation?.getCurrentPosition(
      (pos) => flyToCoordinates(pos.coords.longitude, pos.coords.latitude),
      () => {},
      GEO_OPTIONS,
    );
  };

  if (!token) {
    return (
      <div className="flex flex-1 items-center justify-center p-6 text-center text-muted-foreground">
        <p>
          Set <code className="text-primary">NEXT_PUBLIC_MAPBOX_TOKEN</code> in
          .env.local to enable the map.
        </p>
      </div>
    );
  }

  const hasRegulationZones = (zones?.features.length ?? 0) > 0;
  const showCircles = waterDisplayMode === "circle";
  const showHighlight = waterDisplayMode === "highlight";
  const hasPolygonLayers =
    showHighlight && waterPolygons.features.length > 0;

  const initialViewState = mapFocus
    ? {
        longitude: mapFocus.lng,
        latitude: mapFocus.lat,
        zoom: 12,
      }
    : {
        longitude: center[0],
        latitude: center[1],
        zoom: zoom || BC_DEFAULT_ZOOM,
      };

  const handleMapLoad = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (map) {
      map.on("error", (event) => {
        const message =
          event.error instanceof Error
            ? event.error.message
            : String(event.error ?? "Map failed to load");
        if (/401|403|unauthorized|token/i.test(message)) {
          setMapLoadError(
            "Mapbox rejected this site. In your Mapbox account, add this deployment URL to your token's allowed URLs, then redeploy.",
          );
        } else {
          setMapLoadError(message);
        }
      });
    }
    loadPolygonsForView();
    if (mapFocus) {
      applyMapFocus();
      selectWaterFromFocus();
    } else {
      tryAutoLocate();
    }
  }, [
    mapFocus,
    loadPolygonsForView,
    applyMapFocus,
    selectWaterFromFocus,
    tryAutoLocate,
  ]);

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="pointer-events-none absolute left-0 right-0 top-0 z-10 flex flex-col gap-2 p-3">
        <div className="flex gap-2 overflow-x-auto pr-14">
          <button
            type="button"
            onClick={() =>
              toast({
                title: "Coming soon...",
                duration: 3000,
              })
            }
            className="pointer-events-auto shrink-0 rounded-full border border-border bg-card/90 px-3 py-1 text-xs font-medium text-foreground backdrop-blur"
          >
            Regulations
          </button>
        </div>
        {mapLoadError && (
          <p className="pointer-events-auto rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-foreground backdrop-blur">
            {mapLoadError}
          </p>
        )}
      </div>

      <Map
        ref={mapRef}
        mapboxAccessToken={token}
        initialViewState={initialViewState}
        style={{ width: "100%", height: "100%", minHeight: "calc(100dvh - 4rem)" }}
        mapStyle="mapbox://styles/mapbox/outdoors-v12"
        interactiveLayerIds={[
          ...(showCircles ? (["waters-points"] as const) : []),
          ...(hasPolygonLayers ? WATERS_POLYGON_LAYERS : []),
          ...(showRegulations && hasRegulationZones
            ? (["zones-fill"] as const)
            : []),
        ]}
        onClick={onClick}
        onMoveEnd={onMoveEnd}
        onLoad={handleMapLoad}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {showCircles && displayPoints && displayPoints.features.length > 0 && (
          <Source id="waters-points" type="geojson" data={displayPoints} generateId>
            <Layer
              id="waters-points"
              type="circle"
              minzoom={4}
              paint={{
                "circle-color": [
                  "case",
                  [
                    "all",
                    ["boolean", ["get", "stockingLayerOn"], false],
                    ["has", "lastStockedDate"],
                  ],
                  [
                    "interpolate",
                    ["linear"],
                    ["get", "stockedDaysAgo"],
                    0,
                    "#f59e0b",
                    21,
                    "#fbbf24",
                    90,
                    "#94a3b8",
                  ],
                  "#0ea5e9",
                ],
                "circle-stroke-color": "#ffffff",
                "circle-stroke-width": [
                  "case",
                  ["has", "lastStockedDate"],
                  2,
                  1,
                ],
                "circle-radius": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  5,
                  ["max", 3, ["sqrt", ["coalesce", ["get", "areaHa"], 25]]],
                  10,
                  ["max", 6, ["sqrt", ["coalesce", ["get", "areaHa"], 25]]],
                  14,
                  ["max", 12, ["sqrt", ["coalesce", ["get", "areaHa"], 25]]],
                ],
                "circle-opacity": 0.9,
              }}
            />
            {showLastStockedOnMap && (
              <Layer
                id="waters-stocking-labels"
                type="symbol"
                minzoom={9}
                filter={["has", "lastStockedDate"]}
                layout={{
                  "text-field": [
                    "concat",
                    "Stocked ",
                    ["get", "lastStockedLabel"],
                  ],
                  "text-size": 10,
                  "text-anchor": "top",
                  "text-offset": [0, 0.9],
                  "text-max-width": 12,
                }}
                paint={{
                  "text-color": "#fef3c7",
                  "text-halo-color": "#0f4862",
                  "text-halo-width": 1.2,
                }}
              />
            )}
          </Source>
        )}

        {hasPolygonLayers && (
          <Source id="waters-polygons" type="geojson" data={waterPolygons} generateId>
            <Layer
              id="waters-fill"
              type="fill"
              filter={["!=", ["get", "waterType"], "river"]}
              paint={{
                "fill-color": "#0f4862",
                "fill-opacity": 0.4,
              }}
            />
            <Layer
              id="waters-line"
              type="line"
              paint={{
                "line-color": "#1a5f7a",
                "line-width": 1.5,
              }}
            />
            <Layer
              id="waters-line-hit"
              type="line"
              paint={{
                "line-color": "#000000",
                "line-width": 18,
                "line-opacity": 0,
              }}
            />
          </Source>
        )}

        {showRegulations && hasRegulationZones && zones && (
          <Source id="zones" type="geojson" data={zones}>
            <Layer
              id="zones-fill"
              type="fill"
              paint={{
                "fill-color": [
                  "match",
                  ["get", "zoneType"],
                  "general",
                  ZONE_COLORS.general,
                  "special",
                  ZONE_COLORS.special,
                  "no-kill",
                  ZONE_COLORS["no-kill"],
                  "closed",
                  ZONE_COLORS.closed,
                  "#64748b",
                ],
                "fill-opacity": 0.25,
              }}
            />
          </Source>
        )}
      </Map>

      <motion.div
        className="absolute bottom-20 right-4 z-10"
        whileTap={{ scale: 0.96 }}
      >
        <Button
          size="icon"
          className="h-12 w-12 rounded-full shadow-lg"
          onClick={handleLocate}
          aria-label="Locate me"
        >
          <Locate className="h-5 w-5" />
        </Button>
      </motion.div>

      <WaterBodySheet
        properties={selected}
        stocking={stocking}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
