"use client";

import { useCallback } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { PageTransition } from "@/components/navigation/PageTransition";
import { Button } from "@/components/ui/button";
import { useUserPreferences } from "@/lib/context/UserPreferencesContext";
import { getDb } from "@/lib/db/logbook";
import { exportCsv, exportJson, exportPdf, parseImportJson } from "@/lib/logbook/export";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { StockingAlertForm } from "@/components/settings/StockingAlertForm";

export function SettingsPageClient() {
  const {
    showLastStockedOnMap,
    waterDisplayMode,
    aiIdentifyEnabled,
    measurementUnits,
    setShowLastStockedOnMap,
    setWaterDisplayMode,
    setAiIdentifyEnabled,
    setMeasurementUnits,
  } = useUserPreferences();

  const entries = useLiveQuery(
    () => getDb().entries.orderBy("date").reverse().toArray(),
    [],
    [],
  );

  const handleImport = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      const imported = parseImportJson(text);
      const db = getDb();
      for (const e of imported) {
        const { id: _id, ...rest } = e;
        await db.entries.add(rest);
      }
      toast({ title: `Imported ${imported.length} entries` });
    };
    input.click();
  }, []);

  return (
    <PageTransition>
      <div className="flex flex-col gap-6 p-4">
        <div>
          <h1 className="text-xl font-bold">Settings</h1>
        </div>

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
          <h2 className="text-sm font-medium">Catch logging</h2>
          <p className="text-xs text-muted-foreground">
            Use AI to identify the species and estimate size from your catch photo.
          </p>
          <button
            type="button"
            role="switch"
            aria-checked={aiIdentifyEnabled}
            onClick={() => setAiIdentifyEnabled(!aiIdentifyEnabled)}
            className={cn(
              "flex w-full items-center justify-between rounded-lg border px-4 py-3 text-sm",
              aiIdentifyEnabled ? "border-primary bg-primary/10" : "border-border bg-card",
            )}
          >
            <span>AI catch identification</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-medium",
                aiIdentifyEnabled
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {aiIdentifyEnabled ? "On" : "Off"}
            </span>
          </button>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Units for catch length and weight in the logbook.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["imperial", "Imperial (ft, lb)"],
                  ["metric", "Metric (cm, kg)"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setMeasurementUnits(mode)}
                  className={cn(
                    "rounded-lg border px-3 py-2 text-sm font-medium",
                    measurementUnits === mode
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-medium">Logbook</h2>
          <p className="text-xs text-muted-foreground">
            Export your entries or restore from a backup.
          </p>
          <div className="space-y-2">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => exportCsv(entries ?? [], measurementUnits)}
            >
              Export CSV
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => exportPdf(entries ?? [])}
            >
              Export PDF
            </Button>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => exportJson(entries ?? [])}
            >
              Backup JSON
            </Button>
            <Button variant="outline" className="w-full" onClick={handleImport}>
              Import JSON
            </Button>
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-medium">Stocking alerts</h2>
          <StockingAlertForm />
        </section>
      </div>
    </PageTransition>
  );
}
