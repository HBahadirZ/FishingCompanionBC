"use client";

import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { sheetSpring } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import type { StockingEvent } from "@/lib/types";

interface WaterBodySheetProps {
  properties: Record<string, unknown> | null;
  stocking: StockingEvent[];
  onClose: () => void;
}

export function WaterBodySheet({
  properties,
  stocking,
  onClose,
}: WaterBodySheetProps) {
  const router = useRouter();
  const open = !!properties;

  const name = String(properties?.name ?? properties?.lake ?? "Water body");
  const areaHa = properties?.areaHa ?? properties?.AREA_HA;
  const region = String(properties?.region ?? "");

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
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120) onClose();
            }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={sheetSpring}
            className="absolute bottom-16 left-0 right-0 z-30 max-h-[55vh] overflow-y-auto rounded-t-2xl border border-border bg-card p-5 shadow-xl"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-muted" />
            <h2 className="text-lg font-semibold">{name}</h2>
            {areaHa != null && (
              <p className="text-sm text-muted-foreground">
                {Number(areaHa).toLocaleString()} ha
                {region ? ` · ${region}` : ""}
              </p>
            )}
            <section className="mt-4 space-y-2 text-sm">
              <div>
                <p className="font-medium text-muted-foreground">Regulations</p>
                <p>{regulation}</p>
              </div>
              {lastStocking && (
                <div>
                  <p className="font-medium text-muted-foreground">Last stocking</p>
                  <p>
                    {lastStocking.count.toLocaleString()} {lastStocking.species}{" "}
                    on {lastStocking.date}
                  </p>
                </div>
              )}
            </section>
            <Button
              className="mt-4 w-full"
              onClick={() => {
                const q = new URLSearchParams({
                  water: name,
                  lat: String(properties?.lat ?? ""),
                  lng: String(properties?.lng ?? ""),
                });
                router.push(`/logbook?${q}`);
              }}
            >
              Add to Logbook
            </Button>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
