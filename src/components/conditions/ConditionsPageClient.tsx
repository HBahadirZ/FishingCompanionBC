"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { PageTransition } from "@/components/navigation/PageTransition";
import { ScoreGauge } from "@/components/conditions/ScoreGauge";
import { TideChart } from "@/components/conditions/TideChart";
import { useMapRegion } from "@/lib/context/MapRegionContext";
import { fetchWeather } from "@/lib/weather/open-meteo";
import { loadTideStations, findNearestStation, fetchTides } from "@/lib/tides/client";
import {
  computeCompositeScore,
  computeFactorScores,
  computeHourlyTimeline,
  findBestWindow,
  classifyPressureTrend,
  getTidePhaseAtTime,
  getTideHeightAtTime,
  getSolunarPeriod,
  scoreLabel,
  type SolunarPeriod,
} from "@/lib/scoring";
import { staggerContainer, staggerItem } from "@/lib/motion";
import { cn, formatDate } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { TideEvent } from "@/lib/types";

interface CurrentConditions {
  pressureMsl: number;
  cloudCover: number;
  windSpeedKmh: number;
  temperatureC: number;
  solunar: SolunarPeriod;
}

function formatSolunar(period: SolunarPeriod): string {
  const labels: Record<SolunarPeriod, string> = {
    major_active: "Major active",
    near_major: "Near major",
    minor_active: "Minor active",
    none: "No period",
  };
  return labels[period];
}

export function ConditionsPageClient() {
  const { center, regionLabel } = useMapRegion();
  const [lat, setLat] = useState(center[1]);
  const [lng, setLng] = useState(center[0]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [currentConditions, setCurrentConditions] = useState<CurrentConditions | null>(null);
  const [hourly, setHourly] = useState<Array<{ hour: string; score: number }>>([]);
  const [tideEvents, setTideEvents] = useState<TideEvent[]>([]);
  const [isInland, setIsInland] = useState(false);
  const [outlook, setOutlook] = useState<number[]>([]);

  useEffect(() => {
    setLat(center[1]);
    setLng(center[0]);
  }, [center]);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        let loadLat = lat;
        let loadLng = lng;

        if (navigator.geolocation && center[0] === -125) {
          await new Promise<void>((resolve) => {
            navigator.geolocation.getCurrentPosition(
              (p) => {
                if (!cancelled) {
                  loadLat = p.coords.latitude;
                  loadLng = p.coords.longitude;
                  setLat(loadLat);
                  setLng(loadLng);
                }
                resolve();
              },
              () => resolve(),
              { timeout: 2500, maximumAge: 300_000 },
            );
          });
        }

        const stations = await loadTideStations();
        const nearest = findNearestStation(stations, loadLat, loadLng);
        const inland = !nearest || nearest.distanceKm > 50;

        const from = new Date();
        from.setHours(0, 0, 0, 0);
        const to = new Date(from);
        to.setDate(to.getDate() + 2);

        const [weather, tides] = await Promise.all([
          fetchWeather(loadLat, loadLng),
          !inland && nearest
            ? fetchTides(
                nearest.station.id,
                from.toISOString(),
                to.toISOString(),
              )
            : Promise.resolve([] as TideEvent[]),
        ]);

        if (cancelled) return;

        setIsInland(inland);
        setTideEvents(tides);

        const now = new Date();
        const todayIdx = weather.hourly.findIndex((h) =>
          h.time.startsWith(now.toISOString().slice(0, 10)),
        );
        const idx = todayIdx >= 0 ? todayIdx : 0;
        const current = weather.hourly[idx];
        const prev = weather.hourly[Math.max(0, idx - 3)] ?? current;
        setPressureDetail(
          classifyPressureTrend(current.pressureMsl, prev.pressureMsl).replace(
            /_/g,
            " ",
          ),
        );

        const solunar = getSolunarPeriod(now, loadLat, loadLng);
        const factorScores = computeFactorScores({
          pressureMsl: current.pressureMsl,
          pressureMslPrevious: prev.pressureMsl,
          cloudCover: current.cloudCover,
          windSpeedKmh: current.windSpeedKmh,
          temperatureC: current.temperatureC,
          solunar,
          tideEvents: tides,
          at: now,
          isInland: inland,
        });

        const composite = computeCompositeScore(factorScores);
        if (!cancelled) {
          setCurrentConditions({
            pressureMsl: current.pressureMsl,
            cloudCover: current.cloudCover,
            windSpeedKmh: current.windSpeedKmh,
            temperatureC: current.temperatureC,
            solunar,
          });
          setScore(composite);
        }

        const todayHours = weather.hourly
          .filter((h) => h.time.startsWith(now.toISOString().slice(0, 10)))
          .slice(0, 24)
          .map((h) => ({
            time: h.time,
            pressureMsl: h.pressureMsl,
            cloudCover: h.cloudCover,
            windSpeedKmh: h.windSpeedKmh,
            temperatureC: h.temperatureC,
          }));

        const timeline = computeHourlyTimeline({
          pressureMslPrevious: prev.pressureMsl,
          hours: todayHours,
          lat: loadLat,
          lng: loadLng,
          tideEvents: tides,
          isInland: inland,
        });
        if (!cancelled) setHourly(timeline);

        const dailyScores: number[] = [];
        for (let d = 0; d < 7; d++) {
          const dayStart = idx + d * 24;
          const h = weather.hourly[dayStart];
          if (!h) break;
          const fs = computeFactorScores({
            pressureMsl: h.pressureMsl,
            pressureMslPrevious: weather.hourly[Math.max(0, dayStart - 3)]?.pressureMsl ?? h.pressureMsl,
            cloudCover: h.cloudCover,
            windSpeedKmh: h.windSpeedKmh,
            temperatureC: h.temperatureC,
            solunar: getSolunarPeriod(new Date(h.time), loadLat, loadLng),
            tideEvents: tides,
            isInland: inland,
          });
          dailyScores.push(computeCompositeScore(fs));
        }
        if (!cancelled) setOutlook(dailyScores);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load conditions");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [lat, lng, center]);

  const bestWindow = useMemo(() => findBestWindow(hourly), [hourly]);
  const [pressureDetail, setPressureDetail] = useState("—");

  const factorCards = useMemo(() => {
    if (!currentConditions) return [];

    const now = new Date();
    const tideHeight = getTideHeightAtTime(tideEvents, now);

    return [
      {
        title: "Pressure",
        value: `${Math.round(currentConditions.pressureMsl)} hPa`,
        detail: pressureDetail,
      },
      {
        title: "Tide",
        value: isInland
          ? "N/A"
          : tideHeight != null
            ? `${tideHeight.toFixed(1)} m`
            : "—",
        detail: isInland
          ? "Freshwater — no tide factor"
          : tideEvents.length
            ? getTidePhaseAtTime(tideEvents, now).replace(/_/g, " ")
            : "—",
      },
      {
        title: "Cloud",
        value: `${Math.round(currentConditions.cloudCover)}%`,
        detail: "cover",
      },
      {
        title: "Wind",
        value: `${Math.round(currentConditions.windSpeedKmh)} km/h`,
        detail: "",
      },
      {
        title: "Temp",
        value: `${Math.round(currentConditions.temperatureC)}°C`,
        detail: "",
      },
      {
        title: "Solunar",
        value: formatSolunar(currentConditions.solunar),
        detail: "",
      },
    ];
  }, [currentConditions, tideEvents, isInland, pressureDetail]);

  if (loading) {
    return (
      <PageTransition>
        <div className="space-y-4 p-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mx-auto h-36 w-36 rounded-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-4 p-4 pb-8">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Today · {formatDate(new Date())}
          </p>
          <h1 className="text-xl font-bold">{regionLabel ?? "BC"} Region</h1>
        </div>

        {error && (
          <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
        )}

        <ScoreGauge score={score} />

        {bestWindow && (
          <p className="text-center text-sm text-muted-foreground">
            Best window today:{" "}
            <span className="font-medium text-foreground">
              {new Date(bestWindow.start).toLocaleTimeString("en-CA", {
                hour: "numeric",
                minute: "2-digit",
              })}{" "}
              –{" "}
              {new Date(bestWindow.end).toLocaleTimeString("en-CA", {
                hour: "numeric",
                minute: "2-digit",
              })}
            </span>{" "}
            (score: {bestWindow.score})
          </p>
        )}

        <div className="overflow-x-auto">
          <div className="flex h-24 min-w-max items-end gap-1 px-1">
            {hourly.map((h, i) => (
              <motion.div
                key={h.hour}
                className="flex w-8 flex-col items-center gap-1"
                initial={{ height: 0 }}
                animate={{ height: "auto" }}
                transition={{ delay: i * 0.02 }}
              >
                <motion.div
                  className="w-6 rounded-t bg-primary"
                  initial={{ height: 0 }}
                  animate={{ height: `${Math.max(8, h.score)}%` }}
                  style={{ maxHeight: 72 }}
                />
                <span className="text-[9px] text-muted-foreground">
                  {new Date(h.hour).getHours()}
                </span>
              </motion.div>
            ))}
          </div>
        </div>

        <motion.div
          className="grid auto-rows-fr grid-cols-2 gap-3"
          variants={staggerContainer}
          initial="initial"
          animate="animate"
        >
          {factorCards.map((card) => (
            <motion.div key={card.title} variants={staggerItem} className="h-full">
              <Card className="h-full">
                <CardContent className="flex h-full min-h-[5.5rem] flex-col p-3">
                  <p className="text-xs text-muted-foreground">{card.title}</p>
                  <p className="mt-1 text-lg font-bold leading-tight">{card.value}</p>
                  <p
                    className={cn(
                      "mt-auto min-h-[2.5rem] text-sm capitalize leading-snug text-muted-foreground line-clamp-2",
                      !card.detail && "invisible",
                    )}
                  >
                    {card.detail || "\u00a0"}
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>

        {!isInland && tideEvents.length > 0 && (
          <Card>
            <CardContent className="p-4">
              <p className="mb-2 text-sm font-medium">Tide (24h)</p>
              <TideChart events={tideEvents} />
            </CardContent>
          </Card>
        )}

        <div>
          <p className="mb-2 text-sm font-medium">7-day outlook</p>
          <div className="flex gap-2 overflow-x-auto">
            {outlook.map((s, i) => {
              const d = new Date();
              d.setDate(d.getDate() + i);
              return (
                <div
                  key={i}
                  className="flex shrink-0 flex-col items-center rounded-lg border border-border bg-card px-3 py-2"
                >
                  <span className="text-xs text-muted-foreground">
                    {d.toLocaleDateString("en-CA", { weekday: "short" })}
                  </span>
                  <span
                    className="text-lg font-bold"
                    style={{ color: scoreLabel(s) === "Excellent" ? "#22c55e" : undefined }}
                  >
                    {s}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}

