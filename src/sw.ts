import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkFirst, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    ...defaultCache,
    {
      matcher: /^https:\/\/api\.mapbox\.com\/.*/i,
      handler: new NetworkFirst({
        cacheName: "mapbox-tiles",
        networkTimeoutSeconds: 10,
        plugins: [
          {
            cacheWillUpdate: async ({ response }) =>
              response?.status === 200 ? response : null,
          },
        ],
      }),
    },
    {
      matcher: /\/api\/(stocking|regulations|tides|waters)/,
      handler: new NetworkFirst({
        cacheName: "fishbc-api",
        networkTimeoutSeconds: 10,
      }),
    },
  ],
});

serwist.addEventListeners();
