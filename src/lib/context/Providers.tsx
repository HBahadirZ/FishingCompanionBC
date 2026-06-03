"use client";

import { MapRegionProvider } from "@/lib/context/MapRegionContext";
import { UserPreferencesProvider } from "@/lib/context/UserPreferencesContext";
import { Toaster } from "@/components/ui/toaster";
import type { ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <UserPreferencesProvider>
      <MapRegionProvider>
        <div className="flex min-h-0 flex-1 flex-col">
          {children}
          <Toaster />
        </div>
      </MapRegionProvider>
    </UserPreferencesProvider>
  );
}
