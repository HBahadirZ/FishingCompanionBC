"use client";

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
import { useMapRegion } from "@/lib/context/MapRegionContext";
import { BC_CENTER, BC_DEFAULT_ZOOM } from "@/lib/constants/regions";
import { WaterBodySheet } from "@/components/map/WaterBodySheet";
import { getDb } from "@/lib/db/logbook";
import type { StockingEvent } from "@/lib/types";
import type { FeatureCollection } from "geojson";
import "mapbox-gl/dist/mapbox-gl.css";

const ZONE_COLORS: Record<string, string> = {
  general: "#22c55e",
  special: "#3b82f6",
  "no-kill": "#f59e0b",
  closed: "#ef4444",
};

interface FishingMapProps {
  stocking: StockingEvent[];
}

export function FishingMap({ stocking }: FishingMapProps) {
  const mapRef = useRef<MapRef>(null);
  const { center, zoom, setRegion } = useMapRegion();
  const [layers, setLayers] = useState({
    waters: true,
    stocking: true,
    regulations: true,
  });
  const [lakes, setLakes] = useState<FeatureCollection | null>(null);
  const [zones, setZones] = useState<FeatureCollection | null>(null);
  const [selected, setSelected] = useState<Record<string, unknown> | null>(null);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

  useEffect(() => {
    fetch("/data/waters/lakes.geojson")
      .then((r) => r.json())
      .then(setLakes)
      .catch(() => setLakes({ type: "FeatureCollection", features: [] }));
    fetch("/api/regulations")
      .then((r) => r.json())
      .then(setZones)
      .catch(() => setZones({ type: "FeatureCollection", features: [] }));
  }, []);

  const stockingGeo = useMemo<FeatureCollection>(
    () => ({
      type: "FeatureCollection",
      features: stocking
        .filter((s) => s.lat != null && s.lng != null)
        .map((s) => ({
          type: "Feature" as const,
          properties: s,
          geometry: {
            type: "Point" as const,
            coordinates: [s.lng!, s.lat!],
          },
        })),
    }),
    [stocking],
  );

  const onMoveEnd = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const c = map.getCenter();
    setRegion({
      center: [c.lng, c.lat],
      zoom: map.getZoom(),
    });
  }, [setRegion]);

  const onClick = useCallback((e: MapMouseEvent) => {
    const features = e.features;
    if (!features?.length) {
      setSelected(null);
      return;
    }
    const f = features[0];
    setSelected({
      ...(f.properties ?? {}),
      layer: f.layer?.id,
    });
  }, []);

  const handleLocate = () => {
    navigator.geolocation?.getCurrentPosition((pos) => {
      mapRef.current?.flyTo({
        center: [pos.coords.longitude, pos.coords.latitude],
        zoom: 10,
      });
      setRegion({
        center: [pos.coords.longitude, pos.coords.latitude],
        zoom: 10,
      });
    });
  };

  const handleLongPressEnd = async (lng: number, lat: number) => {
    const label = prompt("Pin label:");
    if (!label) return;
    try {
      const db = getDb();
      await db.pins.add({ label, lat, lng });
    } catch {
      /* dexie unavailable */
    }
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

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="absolute left-0 right-0 top-0 z-10 flex gap-2 overflow-x-auto p-3">
        {(
          [
            ["waters", "Fishable Waters"],
            ["stocking", "Stocking"],
            ["regulations", "Regulations"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() =>
              setLayers((l) => ({ ...l, [key]: !l[key] }))
            }
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-xs font-medium",
              layers[key]
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card/90 text-foreground backdrop-blur",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <Map
        ref={mapRef}
        mapboxAccessToken={token}
        initialViewState={{
          longitude: center[0],
          latitude: center[1],
          zoom: zoom || BC_DEFAULT_ZOOM,
        }}
        style={{ width: "100%", height: "100%", minHeight: "calc(100dvh - 4rem)" }}
        mapStyle="mapbox://styles/mapbox/outdoors-v12"
        interactiveLayerIds={["lakes-fill", "zones-fill"]}
        onClick={onClick}
        onMoveEnd={onMoveEnd}
        onMouseDown={(e) => {
          longPressTimer.current = setTimeout(() => {
            handleLongPressEnd(e.lngLat.lng, e.lngLat.lat);
          }, 600);
        }}
        onMouseUp={() => {
          if (longPressTimer.current) clearTimeout(longPressTimer.current);
        }}
        onTouchStart={(e) => {
          const { lng, lat } = e.lngLat;
          longPressTimer.current = setTimeout(() => {
            handleLongPressEnd(lng, lat);
          }, 600);
        }}
        onTouchEnd={() => {
          if (longPressTimer.current) clearTimeout(longPressTimer.current);
        }}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {layers.waters && lakes && (
          <Source id="lakes" type="geojson" data={lakes}>
            <Layer
              id="lakes-fill"
              type="fill"
              paint={{
                "fill-color": "#0f4c81",
                "fill-opacity": 0.35,
              }}
            />
            <Layer
              id="lakes-line"
              type="line"
              paint={{ "line-color": "#3b82f6", "line-width": 1 }}
            />
          </Source>
        )}

        {layers.regulations && zones && (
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

        {layers.stocking && stockingGeo.features.length > 0 && (
          <Source id="stocking" type="geojson" data={stockingGeo}>
            <Layer
              id="stocking-circles"
              type="circle"
              paint={{
                "circle-radius": 8,
                "circle-color": "#f59e0b",
                "circle-stroke-width": 2,
                "circle-stroke-color": "#fff",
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
