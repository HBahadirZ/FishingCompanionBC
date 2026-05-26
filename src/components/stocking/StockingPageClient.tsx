"use client";

import { useState } from "react";
import useSWR from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { PageTransition } from "@/components/navigation/PageTransition";
import { BC_REGIONS } from "@/lib/constants/regions";
import { staggerContainer, staggerItem } from "@/lib/motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { StockingResponse } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function StockingPageClient() {
  const [region, setRegion] = useState<string>("All");
  const [expanded, setExpanded] = useState<string | null>(null);

  const url =
    region === "All" ? "/api/stocking" : `/api/stocking?region=${encodeURIComponent(region)}`;
  const { data, isLoading } = useSWR<StockingResponse>(url, fetcher);

  const stale =
    data?.lastUpdated &&
    Date.now() - new Date(data.lastUpdated).getTime() > 24 * 60 * 60 * 1000;

  return (
    <PageTransition>
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">Stocking</h1>
          {stale && <Badge variant="stale">Stale data</Badge>}
        </div>
        {data?.lastUpdated && (
          <p className="text-xs text-muted-foreground">
            Last updated {formatDateTime(data.lastUpdated)}
          </p>
        )}

        <div className="flex gap-2 overflow-x-auto pb-1">
          {["All", ...BC_REGIONS].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1 text-xs font-medium",
                region === r
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card",
              )}
            >
              {r}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton-shimmer h-24 rounded-xl" />
            ))}
          </div>
        ) : (
          <motion.div
            className="space-y-3"
            variants={staggerContainer}
            initial="initial"
            animate="animate"
          >
            {(data?.events ?? []).map((event) => (
              <motion.div key={event.id} variants={staggerItem}>
                <Card
                  className="cursor-pointer"
                  onClick={() =>
                    setExpanded(expanded === event.id ? null : event.id)
                  }
                >
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{event.lake}</CardTitle>
                    <p className="text-xs text-muted-foreground">
                      {event.region} · {event.date}
                    </p>
                  </CardHeader>
                  <CardContent className="text-sm">
                    <p>
                      {event.count.toLocaleString()} {event.species}
                    </p>
                    <AnimatePresence>
                      {expanded === event.id && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="mt-3 space-y-2 overflow-hidden border-t border-border pt-3"
                        >
                          {event.directions && (
                            <p className="text-muted-foreground">
                              Directions: {event.directions}
                            </p>
                          )}
                          {event.regulationsUrl && (
                            <a
                              href={event.regulationsUrl}
                              className="text-primary underline"
                              target="_blank"
                              rel="noreferrer"
                            >
                              View regulations
                            </a>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </PageTransition>
  );
}
