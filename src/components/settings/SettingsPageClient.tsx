"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { PageTransition } from "@/components/navigation/PageTransition";
import { Button } from "@/components/ui/button";
import { BC_REGIONS } from "@/lib/constants/regions";
import { useUserPreferences } from "@/lib/context/UserPreferencesContext";
import { getDb } from "@/lib/db/logbook";
import { exportCsv } from "@/lib/logbook/export";
import { cn } from "@/lib/utils";
import { StockingAlertForm } from "@/components/settings/StockingAlertForm";

const selectClassName =
  "flex h-10 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function SettingsPageClient() {
  const {
    stockingRegion,
    showLastStockedOnMap,
    waterDisplayMode,
    setStockingRegion,
    setShowLastStockedOnMap,
    setWaterDisplayMode,
  } = useUserPreferences();

  const entries = useLiveQuery(
    () => getDb().entries.orderBy("date").reverse().toArray(),
    [],
    [],
  );

  return (
    <PageTransition>
      <div className="flex flex-col gap-6 p-4">
        <div>
          <h1 className="text-xl font-bold">Settings</h1>
        </div>

        <section className="space-y-2">
          <h2 className="text-sm font-medium">Default stocking region</h2>
          <p className="text-xs text-muted-foreground">
            Choose which region to show on the{" "}
            <Link href="/stocking" className="text-primary underline">
              Fish
            </Link>{" "}
            tab.
          </p>
          <select
            className={selectClassName}
            value={stockingRegion}
            onChange={(e) => setStockingRegion(e.target.value)}
          >
            <option value="All">All</option>
            {BC_REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-medium">Map</h2>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              How fishable waters appear on the map.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["circle", "Circles"],
                  ["highlight", "Highlighted"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setWaterDisplayMode(mode)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-sm font-medium",
                    waterDisplayMode === mode
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={showLastStockedOnMap}
            onClick={() => setShowLastStockedOnMap(!showLastStockedOnMap)}
            className={cn(
              "flex w-full items-center justify-between rounded-lg border px-4 py-3 text-sm",
              showLastStockedOnMap
                ? "border-primary bg-primary/10"
                : "border-border bg-card",
            )}
          >
            <span>Show last stocked lakes</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-medium",
                showLastStockedOnMap
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {showLastStockedOnMap ? "On" : "Off"}
            </span>
          </button>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-medium">Export logbook</h2>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => exportCsv(entries ?? [])}
          >
            Export CSV
          </Button>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-medium">Stocking alerts</h2>
          <StockingAlertForm />
        </section>
      </div>
    </PageTransition>
  );
}
