import { BottomNav } from "@/components/navigation/BottomNav";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { StaleDataBanner } from "@/components/pwa/StaleDataBanner";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <StaleDataBanner />
      <main className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-y-contain pb-16 [-webkit-overflow-scrolling:touch]">
        {children}
      </main>
      <BottomNav />
      <InstallPrompt />
    </>
  );
}
