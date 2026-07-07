"use client";

import "@/lib/mapbox-client";
import { useCallback, useEffect, useRef, useState } from "react";
import Map, {
  Marker,
  NavigationControl,
  type MapMouseEvent,
  type MapRef,
} from "react-map-gl/mapbox";
import { Loader2, MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { lakeDisplayName } from "@/lib/data/waters-geo";
import { reverseGeocodePlace } from "@/lib/location/geocode";
import {
  findWaterAtPoint,
  normalizePolygonCollection,
} from "@/lib/map/water-pick";
import "mapbox-gl/dist/mapbox-gl.css";

interface ConditionsMapPickerProps {
  open: boolean;
  initialLat: number;
  initialLng: number;
  onClose: () => void;
  onConfirm: (pick: { lat: number; lng: number; label: string }) => void;
}

async function resolvePickLabel(lng: number, lat: number): Promise<string> {
  const buffer = 0.04;
  const bbox = [lng - buffer, lat - buffer, lng + buffer, lat + buffer].join(
    ",",
  );

  try {
    const res = await fetch(
      `/api/waters?type=polygons&bbox=${bbox}&minArea=1`,
    );
    if (res.ok) {
      const fc = normalizePolygonCollection(await res.json());
      const feature = findWaterAtPoint(lng, lat, fc);
      if (feature) {
        return lakeDisplayName(
          (feature.properties ?? {}) as Record<string, unknown>,
        );
      }
    }
  } catch {
    /* fall through */
  }

  const place = await reverseGeocodePlace(lng, lat);
  return place ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export function ConditionsMapPicker({
  open,
  initialLat,
  initialLng,
  onClose,
  onConfirm,
}: ConditionsMapPickerProps) {
  const mapRef = useRef<MapRef>(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null);
  const [label, setLabel] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPin({ lat: initialLat, lng: initialLng });
    setLabel(null);
    setResolving(true);
    resolvePickLabel(initialLng, initialLat)
      .then(setLabel)
      .finally(() => setResolving(false));
  }, [open, initialLat, initialLng]);

  const handleMapClick = useCallback((e: MapMouseEvent) => {
    const { lat, lng } = e.lngLat;
    setPin({ lat, lng });
    setLabel(null);
    setResolving(true);
    resolvePickLabel(lng, lat)
      .then(setLabel)
      .finally(() => setResolving(false));
  }, []);

  const handleConfirm = () => {
    if (!pin || !label) return;
    onConfirm({ lat: pin.lat, lng: pin.lng, label });
    onClose();
  };

  if (!open) return null;

  if (!token) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 p-4">
        <div className="max-w-sm rounded-xl border border-border bg-card p-4 text-center">
          <p className="text-sm text-muted-foreground">
            Set <code className="text-primary">NEXT_PUBLIC_MAPBOX_TOKEN</code> to
            pick a location on the map.
          </p>
          <Button className="mt-3" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  const viewLat = pin?.lat ?? initialLat;
  const viewLng = pin?.lng ?? initialLng;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-background">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <p className="text-sm font-semibold">Pick a spot</p>
          <p className="text-xs text-muted-foreground">
            Tap the map to set your fishing location
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon" onClick={onClose}>
          <X className="size-5" />
        </Button>
      </div>

      <div className="relative min-h-0 flex-1">
        <Map
          ref={mapRef}
          mapboxAccessToken={token}
          initialViewState={{
            longitude: viewLng,
            latitude: viewLat,
            zoom: 11,
          }}
          style={{ width: "100%", height: "100%" }}
          mapStyle="mapbox://styles/mapbox/outdoors-v12"
          onClick={handleMapClick}
        >
          <NavigationControl position="top-right" />
          {pin && (
            <Marker longitude={pin.lng} latitude={pin.lat} anchor="bottom">
              <MapPin className="size-8 fill-primary text-primary drop-shadow" />
            </Marker>
          )}
        </Map>
      </div>

      <div className="space-y-3 border-t border-border p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div className="min-h-[2.5rem]">
          {resolving ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Identifying location…
            </p>
          ) : (
            <p className="text-sm font-medium">{label ?? "Tap the map"}</p>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="flex-1" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={!pin || !label || resolving}
            onClick={handleConfirm}
          >
            Use this spot
          </Button>
        </div>
      </div>
    </div>
  );
}
