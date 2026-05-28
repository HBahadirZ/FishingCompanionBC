"use client";

import dynamic from "next/dynamic";
import { PageTransition } from "@/components/navigation/PageTransition";
import { Skeleton } from "@/components/ui/skeleton";

const FishingMap = dynamic(
  () => import("@/components/map/FishingMap").then((m) => m.FishingMap),
  {
    ssr: false,
    loading: () => <Skeleton className="m-4 h-[70dvh] w-full rounded-xl" />,
  },
);

export function MapPageClient() {
  return (
    <PageTransition>
      <FishingMap stocking={[]} />
    </PageTransition>
  );
}
