import Dexie, { type EntityTable } from "dexie";
import type { LogbookEntry, MapPin } from "@/lib/types";

export class LogbookDatabase extends Dexie {
  entries!: EntityTable<LogbookEntry, "id">;
  pins!: EntityTable<MapPin, "id">;
  meta!: EntityTable<{ key: string; value: string }, "key">;

  constructor() {
    super("FishBCLogbook");
    this.version(1).stores({
      entries: "++id, date, waterBodyId, species",
      pins: "++id, lat, lng",
      meta: "key",
    });
  }
}

export const db = typeof window !== "undefined" ? new LogbookDatabase() : null;

export function getDb(): LogbookDatabase {
  if (!db) throw new Error("Dexie is only available in the browser");
  return db;
}
