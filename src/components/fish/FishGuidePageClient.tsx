"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Info, MapPin, Search } from "lucide-react";
import { SpeciesPickerGrid } from "@/components/fish/SpeciesPickerGrid";
import { PageTransition } from "@/components/navigation/PageTransition";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { encounterBadgeVariant } from "@/lib/constants/encounter";
import { sortSpeciesWatersByDistance } from "@/lib/data/fish-guide-query";
import { useGuideLocation } from "@/lib/hooks/useGuideLocation";
import type {
  EncounterLikelihood,
  FishGuideQueryResponse,
  FishGuideSpeciesEntry,
} from "@/lib/types";
import { cn } from "@/lib/utils";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function FishGuidePageClient() {
  const [selectedSpecies, setSelectedSpecies] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [showLegend, setShowLegend] = useState(false);
  const { location, loading: locationLoading } = useGuideLocation();

  const guideUrl = useMemo(() => {
    if (!location) return null;
    const q = new URLSearchParams({
      lat: String(location.lat),
      lng: String(location.lng),
      radiusKm: "50",
    });
    return `/api/fish-guide?${q}`;
  }, [location]);

  const { data, isLoading: guideLoading } = useSWR<FishGuideQueryResponse>(
    guideUrl,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 300_000 },
  );

  const isLoading = locationLoading || guideLoading;
  const bySpecies = data?.bySpecies ?? [];
  const q = search.trim().toLowerCase();
  const filteredSpecies = q
    ? bySpecies.filter((s) => s.name.toLowerCase().includes(q))
    : bySpecies;

  const speciesEntry = bySpecies.find((s) => s.name === selectedSpecies);

  if (selectedSpecies && speciesEntry && location) {
    const sortedEntry: FishGuideSpeciesEntry = {
      ...speciesEntry,
      waters: sortSpeciesWatersByDistance(
        speciesEntry.waters,
        location.lat,
        location.lng,
      ),
    };
    return (
      <PageTransition>
        <SpeciesDetailView
          entry={sortedEntry}
          legend={data?.legend}
          onBack={() => {
            setSelectedSpecies(null);
            setShowLegend(false);
          }}
          showLegend={showLegend}
          onToggleLegend={() => setShowLegend((v) => !v)}
        />
      </PageTransition>
    );
  }

  if (selectedSpecies && speciesEntry) {
    return (
      <PageTransition>
        <SpeciesDetailView
          entry={speciesEntry}
          legend={data?.legend}
          onBack={() => {
            setSelectedSpecies(null);
            setShowLegend(false);
          }}
          showLegend={showLegend}
          onToggleLegend={() => setShowLegend((v) => !v)}
        />
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="flex flex-col gap-4 p-4">
        <div>
          <h1 className="text-xl font-bold">Fish guide</h1>
          <p className="text-sm text-muted-foreground">
            Species and waters near you
          </p>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search species…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {!isLoading && bySpecies.length === 0 && (
          <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Nothing nearby</p>
            <p className="mt-1">
              The BC fish guide lists curated rivers, lakes, and tidal hotspots.
              Move the map closer to a fishing area or enable location to see
              species near you.
            </p>
          </div>
        )}

        <SpeciesPickerGrid
          species={filteredSpecies}
          isLoading={isLoading}
          onSelect={setSelectedSpecies}
        />
      </div>
    </PageTransition>
  );
}

function SpeciesDetailView({
  entry,
  legend,
  onBack,
  showLegend,
  onToggleLegend,
}: {
  entry: FishGuideSpeciesEntry;
  legend?: FishGuideQueryResponse["legend"];
  onBack: () => void;
  showLegend: boolean;
  onToggleLegend: () => void;
}) {
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onBack}
          className="mt-0.5 rounded-lg p-2 text-muted-foreground hover:bg-muted"
          aria-label="Back to species list"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold">{entry.name}</h1>
          <p className="text-sm text-muted-foreground">
            {entry.waters.length} waters nearby · best options first
          </p>
        </div>
        {legend && (
          <button
            type="button"
            onClick={onToggleLegend}
            className="rounded-lg p-2 text-muted-foreground hover:bg-muted"
            aria-label="Encounter legend"
          >
            <Info className="h-5 w-5" />
          </button>
        )}
      </div>

      <AnimatePresence>
        {showLegend && legend && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden rounded-lg border border-border bg-muted/30 p-3 text-xs"
          >
            <p className="mb-2 font-medium">Encounter likelihood</p>
            <ul className="space-y-1.5 text-muted-foreground">
              {(Object.keys(legend) as EncounterLikelihood[]).map((key) => (
                <li key={key}>
                  <span className="font-medium text-foreground">{key}:</span>{" "}
                  {legend[key]}
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-3">
        {entry.waters.map((water, i) => (
          <Card key={`${water.waterId}-${i}`}>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <CardTitle className="text-base">{water.waterName}</CardTitle>
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="outline" className="capitalize">
                    {water.waterType === "tidal"
                      ? "Tidal / salt"
                      : water.waterType}
                  </Badge>
                  <Badge variant="secondary">{water.regionLabel}</Badge>
                  <Badge variant={encounterBadgeVariant(water.encounter)}>
                    {water.encounter}
                  </Badge>
                </div>
              </div>
              {water.bestSeason && (
                <p className="text-xs text-muted-foreground">
                  Best season: {water.bestSeason}
                </p>
              )}
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {water.tips && (
                <div>
                  <p className="font-medium text-muted-foreground">
                    Tips & where to fish
                  </p>
                  <p className="mt-1">{water.tips}</p>
                </div>
              )}
              {water.lat != null && water.lng != null && (
                <Link
                  href={`/?lat=${water.lat}&lng=${water.lng}&water=${encodeURIComponent(water.waterName)}`}
                  className={cn(
                    "inline-flex items-center gap-1.5 text-primary underline-offset-2 hover:underline",
                  )}
                >
                  <MapPin className="h-4 w-4" />
                  View on map
                </Link>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
