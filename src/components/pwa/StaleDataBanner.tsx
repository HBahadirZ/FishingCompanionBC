"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export function StaleDataBanner() {
  const pathname = usePathname();
  const [offline, setOffline] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!pathname?.startsWith("/stocking") && pathname !== "/") return;
    fetch("/api/stocking?summary=1")
      .then((r) => r.json())
      .then((d) => setLastUpdated(d.lastUpdated))
      .catch(() => setLastUpdated(null));
  }, [pathname]);

  if (!offline && !lastUpdated) return null;

  const showStale =
    lastUpdated &&
    Date.now() - new Date(lastUpdated).getTime() > 24 * 60 * 60 * 1000;

  if (!offline && !showStale) return null;

  return (
    <div className="bg-amber-500/10 px-3 py-1.5 text-center text-xs text-amber-400">
      {offline ? "Offline — " : ""}
      {lastUpdated
        ? `Data last updated ${new Date(lastUpdated).toLocaleString("en-CA")}`
        : "Using cached data"}
    </div>
  );
}
