"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, LocateFixed, Map, Search, Waves } from "lucide-react";
import { ConditionsMapPicker } from "@/components/conditions/ConditionsMapPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchWaters } from "@/lib/data/search-waters";
import { loadWatersIndexClient } from "@/lib/data/waters-client";
import { searchPlaces } from "@/lib/location/geocode";
import type { ConditionsLocationSource } from "@/lib/hooks/useConditionsLocation";
import { cn } from "@/lib/utils";

type SearchResult =
  | {
      key: string;
      label: string;
      sublabel: string;
      lat: number;
      lng: number;
      kind: "water";
    }
  | {
      key: string;
      label: string;
      sublabel: string;
      lat: number;
      lng: number;
      kind: "address";
    };

interface ConditionsLocationPickerProps {
  source: ConditionsLocationSource | undefined;
  currentLabel: string;
  currentLat: number;
  currentLng: number;
  locating: boolean;
  gpsError: string | null;
  onUseGps: () => void;
  onPick: (pick: {
    lat: number;
    lng: number;
    label: string;
    source: "search" | "map";
  }) => void;
}

export function ConditionsLocationPicker({
  source,
  currentLabel,
  currentLat,
  currentLng,
  locating,
  gpsError,
  onUseGps,
  onPick,
}: ConditionsLocationPickerProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (source !== "search" && source !== "map") {
      setQuery("");
    }
  }, [source, currentLabel]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const runSearch = useCallback(async (value: string) => {
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    try {
      const [waters, places] = await Promise.all([
        loadWatersIndexClient(),
        searchPlaces(trimmed),
      ]);

      const waterResults: SearchResult[] = searchWaters(waters, trimmed).map(
        (w) => ({
          key: `water-${w.id}`,
          label: w.name,
          sublabel: w.type === "river" ? "River" : "Lake",
          lat: w.lat,
          lng: w.lng,
          kind: "water" as const,
        }),
      );

      const placeResults: SearchResult[] = places.map((p, i) => ({
        key: `place-${i}-${p.label}`,
        label: p.label,
        sublabel: "Address",
        lat: p.lat,
        lng: p.lng,
        kind: "address" as const,
      }));

      setResults([...waterResults, ...placeResults].slice(0, 10));
    } finally {
      setSearching(false);
    }
  }, []);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setOpen(true);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void runSearch(value);
    }, 250);
  };

  const handleSelect = (result: SearchResult) => {
    setQuery(result.label);
    setOpen(false);
    setResults([]);
    onPick({
      lat: result.lat,
      lng: result.lng,
      label: result.label,
      source: "search",
    });
  };

  const sourceHint =
    source === "gps"
      ? "Using your location"
      : source === "map"
        ? "Picked on map"
        : source === "search"
          ? "Search result"
          : null;

  return (
    <>
      <div className="space-y-2">
        <div ref={containerRef} className="relative">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search lake, river, or address…"
              value={
                query ||
                (source === "search" || source === "map" ? currentLabel : "")
              }
              onChange={(e) => handleQueryChange(e.target.value)}
              onFocus={() => {
                if (query.trim().length >= 2) setOpen(true);
              }}
            />
            {searching && (
              <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>

          {open && results.length > 0 && (
            <ul className="absolute z-10 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-border bg-card shadow-lg">
              {results.map((result) => (
                <li key={result.key}>
                  <button
                    type="button"
                    className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm hover:bg-muted/60"
                    onClick={() => handleSelect(result)}
                  >
                    {result.kind === "water" ? (
                      <Waves className="mt-0.5 size-4 shrink-0 text-primary" />
                    ) : (
                      <Search className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    )}
                    <span>
                      <span className="block font-medium">{result.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {result.sublabel}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1"
            disabled={locating}
            onClick={onUseGps}
          >
            {locating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LocateFixed className="size-4" />
            )}
            <span className="ml-1.5">Near me</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => setMapOpen(true)}
          >
            <Map className="size-4" />
            <span className="ml-1.5">Pick on map</span>
          </Button>
        </div>

        {sourceHint && !gpsError && (
          <p className={cn("text-xs text-muted-foreground")}>{sourceHint}</p>
        )}
        {gpsError && (
          <p className={cn("text-xs text-muted-foreground")}>{gpsError}</p>
        )}
      </div>
      <ConditionsMapPicker
        open={mapOpen}
        initialLat={currentLat}
        initialLng={currentLng}
        onClose={() => setMapOpen(false)}
        onConfirm={(pick) =>
          onPick({ ...pick, source: "map" })
        }
      />
    </>
  );
}
