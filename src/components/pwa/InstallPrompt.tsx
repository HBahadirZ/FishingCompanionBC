"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const dismissed = localStorage.getItem("fishbc-install-dismissed");
    if (dismissed) return;

    const timer = setTimeout(() => setVisible(true), 30000);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem("fishbc-install-dismissed", "1");
    setVisible(false);
  };

  const install = async () => {
    if (deferred) {
      await deferred.prompt();
      dismiss();
    } else {
      dismiss();
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          className="fixed bottom-16 left-0 right-0 z-50 mx-3 rounded-xl border border-border bg-card p-4 shadow-xl"
        >
          <button
            type="button"
            className="absolute right-2 top-2 text-muted-foreground"
            onClick={dismiss}
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
          <p className="pr-6 text-sm font-medium">
            Add to your home screen for the best experience
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Works offline for your logbook and cached maps.
          </p>
          <Button className="mt-3 w-full" size="sm" onClick={install}>
            Install
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
