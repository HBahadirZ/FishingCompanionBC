"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import Link from "next/link";
import { motion, AnimatePresence, useDragControls } from "framer-motion";
import { sheetSpring } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { encounterBadgeVariant } from "@/lib/constants/encounter";
import { useGuideLocation } from "@/lib/hooks/useGuideLocation";
import { ENCOUNTER_RANK } from "@/lib/types";
import type { FishGuideQueryResponse, StockingEvent } from "@/lib/types";

const fishGuideFetcher = (url: string) => fetch(url).then((r) => r.json());

interface WaterBodySheetProps {
  properties: Record<string, unknown> | null;
  stocking: StockingEvent[];
  onClose: () => void;
}

function waterTypeLabel(type: string): string {
  if (type === "tidal") return "Tidal / salt";
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export function WaterBodySheet({
  properties,
  stocking,
  onClose,
}: WaterBodySheetProps) {
  const router = useRouter();
  const dragControls = useDragControls();
  const { location } = useGuideLocation();
  const open = !!properties;

  const name = String(properties?.name ?? properties?.lake ?? "Water body");
  const areaHa = properties?.areaHa ?? properties?.AREA_HA;
  const region = String(properties?.region ?? "");

  const featureLat = Number(properties?.lat);
  const featureLng = Number(properties?.lng);
  const anchorLat = Number.isFinite(featureLat)
    ? featureLat
    : location?.lat;
  const anchorLng = Number.isFinite(featureLng)
    ? featureLng
    : location?.lng;

  const guideUrl = useMemo(() => {
    if (!open || anchorLat == null || anchorLng == null) return null;
    const q = new URLSearchParams({
      lat: String(anchorLat),
      lng: String(anchorLng),
      radiusKm: "15",
      name,
    });
    return `/api/fish-guide?${q}`;
  }, [open, anchorLat, anchorLng, name]);

  const { data: guideResponse } = useSWR<FishGuideQueryResponse>(
    guideUrl,
    fishGuideFetcher,
    { revalidateOnFocus: false },
  );

  const guideWater = guideResponse?.waters[0];

  const sortedSpecies = guideWater
    ? [...guideWater.species].sort(
        (a, b) => ENCOUNTER_RANK[b.encounter] - ENCOUNTER_RANK[a.encounter],
      )
    : [];

  const lastStockingFromMap = properties?.lastStockedDate
    ? {
        lake: name,
        date: String(properties.lastStockedDate),
        species: String(properties.lastStockedSpecies ?? "Trout"),
        count: Number(properties.lastStockedCount ?? 0),
        region: String(properties.region ?? ""),
      }
    : null;

  const lastStocking =
    lastStockingFromMap ??
    stocking.find((s) =>
      s.lake.toLowerCase().includes(name.toLowerCase().slice(0, 6)),
    );

  const regulation = properties?.summary
    ? String(properties.summary)
    : properties?.zoneType
      ? `${String(properties.zoneType)} zone — ${properties?.season ?? ""} ${properties?.limit ?? ""}`
      : "Check current regulations before fishing.";

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="absolute inset-0 z-20 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120) onClose();
            }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={sheetSpring}
            className="absolute bottom-16 left-0 right-0 z-30 flex max-h-[55vh] flex-col rounded-t-2xl border border-border bg-card shadow-xl"
          >
            <div
              className="shrink-0 cursor-grab touch-none px-5 pt-3 active:cursor-grabbing"
              onPointerDown={(e) => dragControls.start(e)}
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-5 pb-5 [-webkit-overflow-scrolling:touch]">
              <h2 className="text-lg font-semibold">{name}</h2>
              {areaHa != null && (
                <p className="text-sm text-muted-foreground">
                  {Number(areaHa).toLocaleString()} ha
                  {region ? ` · ${region}` : ""}
                </p>
              )}
              {guideWater && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge variant="outline">
                    {waterTypeLabel(guideWater.type)}
                  </Badge>
                  <Badge variant="secondary">{guideWater.regionLabel}</Badge>
                </div>
              )}
              <section className="mt-4 space-y-2 text-sm">
                <div>
                  <p className="font-medium text-muted-foreground">
                    Regulations
                  </p>
                  <p>{regulation}</p>
                </div>
                {lastStocking && (
                  <div>
                    <p className="font-medium text-muted-foreground">
                      Last stocking
                    </p>
                    <p>
                      {lastStocking.count.toLocaleString()}{" "}
                      {lastStocking.species} on {lastStocking.date}
                    </p>
                  </div>
                )}
                {sortedSpecies.length > 0 ? (
                  <div>
                    <p className="font-medium text-muted-foreground">
                      Target species
                    </p>
                    <ul className="mt-2 space-y-2">
                      {sortedSpecies.map((sp) => (
                        <li
                          key={sp.name}
                          className="rounded-lg border border-border bg-muted/20 px-3 py-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="font-medium">{sp.name}</span>
                            <Badge
                              variant={encounterBadgeVariant(sp.encounter)}
                            >
                              {sp.encounter}
                            </Badge>
                          </div>
                          {sp.bestSeason && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              {sp.bestSeason}
                            </p>
                          )}
                          {sp.tips && (
                            <p className="mt-1.5 text-xs leading-relaxed">
                              {sp.tips}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2">
                      <Link href="/fish" className="text-xs text-primary underline">
                        Open fish guide
                      </Link>
                    </p>
                  </div>
                ) : (
                  guideUrl && (
                    <p className="text-xs text-muted-foreground">
                      No BC fish guide entry nearby for this water.
                    </p>
                  )
                )}
              </section>
              <Button
                className="mt-4 w-full"
                onClick={() => {
                  const q = new URLSearchParams({
                    water: name,
                    lat: String(properties?.lat ?? anchorLat ?? ""),
                    lng: String(properties?.lng ?? anchorLng ?? ""),
                  });
                  router.push(`/logbook?${q}`);
                }}
              >
                Add to Logbook
              </Button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
