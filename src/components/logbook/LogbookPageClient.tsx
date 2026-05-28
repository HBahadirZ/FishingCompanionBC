"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { Plus, Trash2, Download, Upload } from "lucide-react";
import { PageTransition } from "@/components/navigation/PageTransition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDb } from "@/lib/db/logbook";
import { exportCsv, exportJson, exportPdf, parseImportJson } from "@/lib/logbook/export";
import { fetchWeather } from "@/lib/weather/open-meteo";
import { toast } from "@/hooks/use-toast";
import { loadWatersIndexClient } from "@/lib/data/waters-client";
import type { LogbookEntry, WaterIndexEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

export function LogbookPageClient() {
  const searchParams = useSearchParams();
  const [showForm, setShowForm] = useState(false);
  const [waters, setWaters] = useState<WaterIndexEntry[]>([]);
  const [form, setForm] = useState<Partial<LogbookEntry>>({
    date: new Date().toISOString().slice(0, 16),
    species: "Rainbow Trout",
    count: 1,
    locationText: "",
  });
  const [swipeId, setSwipeId] = useState<number | null>(null);

  const entries = useLiveQuery(
    () => getDb().entries.orderBy("date").reverse().toArray(),
    [],
    [],
  );

  useEffect(() => {
    loadWatersIndexClient().then(setWaters).catch(() => setWaters([]));
  }, []);

  useEffect(() => {
    const water = searchParams.get("water");
    if (water) {
      setForm((f) => ({
        ...f,
        waterBodyName: water,
        locationText: water,
      }));
      setShowForm(true);
    }
  }, [searchParams]);

  const stats = useMemo(() => {
    const trips = entries?.length ?? 0;
    const totalCatch = entries?.reduce((s, e) => s + e.count, 0) ?? 0;
    const speciesCount: Record<string, number> = {};
    entries?.forEach((e) => {
      speciesCount[e.species] = (speciesCount[e.species] ?? 0) + e.count;
    });
    const topSpecies = Object.entries(speciesCount).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
    return { trips, totalCatch, topSpecies };
  }, [entries]);

  const grouped = useMemo(() => {
    const map = new Map<string, LogbookEntry[]>();
    entries?.forEach((e) => {
      const month = e.date.slice(0, 7);
      if (!map.has(month)) map.set(month, []);
      map.get(month)!.push(e);
    });
    return map;
  }, [entries]);

  const handleSave = async () => {
    const db = getDb();
    let weatherJson = form.weatherJson;
    if (form.lat && form.lng && !weatherJson) {
      try {
        const w = await fetchWeather(form.lat, form.lng);
        const h = w.hourly[0];
        weatherJson = JSON.stringify({
          temp: h.temperatureC,
          wind: h.windSpeedKmh,
          cloud: h.cloudCover,
        });
      } catch {
        /* optional */
      }
    }
    await db.entries.add({
      date: form.date ?? new Date().toISOString(),
      locationText: form.locationText ?? "",
      lat: form.lat,
      lng: form.lng,
      waterBodyId: form.waterBodyId,
      waterBodyName: form.waterBodyName,
      species: form.species ?? "Unknown",
      count: form.count ?? 1,
      sizeCm: form.sizeCm,
      weightG: form.weightG,
      gear: form.gear,
      weatherJson,
      notes: form.notes,
      photoBlob: form.photoBlob,
    });
    setShowForm(false);
    setForm({
      date: new Date().toISOString().slice(0, 16),
      species: "Rainbow Trout",
      count: 1,
      locationText: "",
    });
  };

  const handleDelete = useCallback(async (id: number) => {
    const db = getDb();
    const entry = await db.entries.get(id);
    await db.entries.delete(id);
    toast({
      title: "Entry deleted",
      action: (
        <button
          type="button"
          className="text-sm font-medium text-primary"
          onClick={async () => {
            if (entry) await db.entries.add(entry);
          }}
        >
          Undo
        </button>
      ),
      duration: 3000,
    });
  }, []);

  const handleGps = () => {
    navigator.geolocation?.getCurrentPosition((pos) => {
      setForm((f) => ({
        ...f,
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        locationText: f.locationText || `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
      }));
    });
  };

  const handleImport = () => {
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
  };

  return (
    <PageTransition>
      <div className="flex flex-col gap-4 p-4 pb-24">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">Logbook</h1>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => exportCsv(entries ?? [])}>
              <Download className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={handleImport}>
              <Upload className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <Card className="bg-primary/10 border-primary/30">
          <CardContent className="flex justify-around py-4 text-center text-sm">
            <div>
              <p className="text-2xl font-bold">{stats.trips}</p>
              <p className="text-muted-foreground">Trips</p>
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.totalCatch}</p>
              <p className="text-muted-foreground">Catch</p>
            </div>
            <div>
              <p className="text-lg font-bold truncate max-w-[100px]">{stats.topSpecies}</p>
              <p className="text-muted-foreground">Top species</p>
            </div>
          </CardContent>
        </Card>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportPdf(entries ?? [])}>
            Export PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportJson(entries ?? [])}>
            Backup JSON
          </Button>
        </div>

        <LayoutGroup>
          <AnimatePresence>
            {showForm && (
              <motion.div
                layoutId="logbook-fab"
                className="rounded-xl border border-border bg-card p-4"
              >
                <h2 className="mb-3 font-semibold">New entry</h2>
                <div className="space-y-3">
                  <Input
                    type="datetime-local"
                    value={form.date?.slice(0, 16)}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                  <Input
                    placeholder="Location"
                    value={form.locationText}
                    onChange={(e) => setForm({ ...form, locationText: e.target.value })}
                  />
                  <Input
                    placeholder="Water body"
                    list="waters-list"
                    value={form.waterBodyName ?? ""}
                    onChange={(e) => {
                      const name = e.target.value;
                      const match = waters.find(
                        (w) => w.name.toLowerCase() === name.toLowerCase(),
                      );
                      setForm({
                        ...form,
                        waterBodyName: name,
                        waterBodyId: match?.id,
                        lat: match?.lat ?? form.lat,
                        lng: match?.lng ?? form.lng,
                      });
                    }}
                  />
                  <datalist id="waters-list">
                    {waters.slice(0, 200).map((w) => (
                      <option key={w.id} value={w.name} />
                    ))}
                  </datalist>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Species"
                      value={form.species}
                      onChange={(e) => setForm({ ...form, species: e.target.value })}
                    />
                    <Input
                      type="number"
                      placeholder="Count"
                      value={form.count}
                      onChange={(e) =>
                        setForm({ ...form, count: parseInt(e.target.value, 10) || 0 })
                      }
                    />
                  </div>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      placeholder="Size (cm)"
                      onChange={(e) =>
                        setForm({ ...form, sizeCm: parseFloat(e.target.value) })
                      }
                    />
                    <Input
                      type="number"
                      placeholder="Weight (g)"
                      onChange={(e) =>
                        setForm({ ...form, weightG: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                  <Input
                    placeholder="Gear / method"
                    onChange={(e) => setForm({ ...form, gear: e.target.value })}
                  />
                  <Input
                    placeholder="Notes"
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  />
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setForm({ ...form, photoBlob: file });
                    }}
                  />
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={handleGps}>
                      Use GPS
                    </Button>
                    <Button className="flex-1" onClick={handleSave}>
                      Save
                    </Button>
                    <Button variant="ghost" onClick={() => setShowForm(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </LayoutGroup>

        {Array.from(grouped.entries()).map(([month, items]) => (
          <div key={month}>
            <h2 className="mb-2 text-sm font-medium text-muted-foreground">{month}</h2>
            <div className="space-y-2">
              {items.map((entry) => (
                <div
                  key={entry.id}
                  className="relative overflow-hidden"
                  onTouchStart={() => entry.id && setSwipeId(entry.id)}
                >
                  <motion.div
                    drag="x"
                    dragConstraints={{ left: -80, right: 0 }}
                    onDragEnd={(_, info) => {
                      if (info.offset.x < -60 && entry.id) {
                        handleDelete(entry.id);
                      }
                      setSwipeId(null);
                    }}
                    className={cn(
                      "rounded-xl border border-border bg-card p-4",
                      swipeId === entry.id && "border-destructive/50",
                    )}
                  >
                    <p className="font-medium">{entry.species} × {entry.count}</p>
                    <p className="text-sm text-muted-foreground">
                      {entry.waterBodyName || entry.locationText}
                    </p>
                    <p className="text-xs text-muted-foreground">{entry.date}</p>
                    {entry.id && (
                      <button
                        type="button"
                        className="absolute right-3 top-3 text-destructive"
                        onClick={() => handleDelete(entry.id!)}
                        aria-label="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </motion.div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {!showForm && (
          <motion.button
            layoutId="logbook-fab"
            type="button"
            className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"
            whileTap={{ scale: 0.96 }}
            onClick={() => setShowForm(true)}
            aria-label="Add entry"
          >
            <Plus className="h-6 w-6" />
          </motion.button>
        )}
      </div>
    </PageTransition>
  );
}
