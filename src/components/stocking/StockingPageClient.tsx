"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { PageTransition } from "@/components/navigation/PageTransition";
import { useUserPreferences } from "@/lib/context/UserPreferencesContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { StockingResponse } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function StockingPageClient() {
  const { stockingRegion } = useUserPreferences();
  const [expanded, setExpanded] = useState<string | null>(null);

  const params = new URLSearchParams({ limit: "400", days: "120" });
  if (stockingRegion !== "All") params.set("region", stockingRegion);
  const url = `/api/stocking?${params}`;
  const { data, isLoading } = useSWR<StockingResponse>(url, fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
  });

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
            {data.total != null && data.events.length < data.total
              ? ` · showing ${data.events.length.toLocaleString()} recent of ${data.total.toLocaleString()}`
              : null}
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          Showing: {stockingRegion}.{" "}
          <Link href="/settings" className="text-primary underline">
            Change in Settings
          </Link>
        </p>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton-shimmer h-24 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {(data?.events ?? []).map((event) => (
              <div key={event.id}>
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
              </div>
            ))}
          </div>
        )}
      </div>
    </PageTransition>
  );
}
