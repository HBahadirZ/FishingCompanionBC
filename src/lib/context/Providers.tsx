"use client";

import { MapRegionProvider } from "@/lib/context/MapRegionContext";
import { Toaster } from "@/components/ui/toaster";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MapRegionProvider>
      {children}
      <Toaster />
    </MapRegionProvider>
  );
}
