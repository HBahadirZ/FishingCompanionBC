"use client";

import dynamic from "next/dynamic";
import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { PageTransition } from "@/components/navigation/PageTransition";
import { Skeleton } from "@/components/ui/skeleton";

const FishingMap = dynamic(
  () => import("@/components/map/FishingMap").then((m) => m.FishingMap),
  {
    ssr: false,
    loading: () => <Skeleton className="m-4 h-[70dvh] w-full rounded-xl" />,
  },
);

function MapWithFocus() {
  const searchParams = useSearchParams();
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");
  const waterParam = searchParams.get("water");

  const mapFocus = useMemo(() => {
    const lat = parseFloat(latParam ?? "");
    const lng = parseFloat(lngParam ?? "");
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng, label: waterParam ?? undefined };
  }, [latParam, lngParam, waterParam]);

  const focusKey = mapFocus
    ? `${mapFocus.lat},${mapFocus.lng},${mapFocus.label ?? ""}`
    : "map-default";

  return (
    <FishingMap key={focusKey} stocking={[]} mapFocus={mapFocus} />
  );
}

export function MapPageClient() {
  return (
    <PageTransition>
      <Suspense
        fallback={<Skeleton className="m-4 h-[70dvh] w-full rounded-xl" />}
      >
        <MapWithFocus />
      </Suspense>
    </PageTransition>
  );
}
