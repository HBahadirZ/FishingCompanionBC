import { Suspense } from "react";
import { LogbookPageClient } from "@/components/logbook/LogbookPageClient";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata = { title: "Logbook" };

export default function LogbookPage() {
  return (
    <Suspense fallback={<Skeleton className="m-4 h-40 rounded-xl" />}>
      <LogbookPageClient />
    </Suspense>
  );
}
