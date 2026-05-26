import { MapPageClient } from "@/components/map/MapPageClient";

export const metadata = {
  title: "Map",
  description: "Explore BC fishable waters, stocking, and regulations",
};

export default function MapPage() {
  return <MapPageClient />;
}
