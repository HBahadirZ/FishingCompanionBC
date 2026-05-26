"use client";

import dynamic from "next/dynamic";
import useSWR from "swr";
import { PageTransition } from "@/components/navigation/PageTransition";
import type { StockingResponse } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";

const FishingMap = dynamic(
  () => import("@/components/map/FishingMap").then((m) => m.FishingMap),
  {
    ssr: false,
    loading: () => <Skeleton className="m-4 h-[70dvh] w-full rounded-xl" />,
  },
);

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function MapPageClient() {
  const { data } = useSWR<StockingResponse>("/api/stocking", fetcher);
  const events = data?.events ?? [];

  return (
    <PageTransition>
      <FishingMap stocking={events} />
    </PageTransition>
  );
}
