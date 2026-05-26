"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PageTransition } from "@/components/navigation/PageTransition";
import { BC_REGIONS } from "@/lib/constants/regions";
import { STOCKING_SPECIES } from "@/lib/constants/species";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function AlertsPageClient() {
  const [regions, setRegions] = useState<string[]>([]);
  const [species, setSpecies] = useState<string[]>([]);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  const toggle = (list: string[], item: string, set: (v: string[]) => void) => {
    set(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const handleSubmit = async () => {
    if (!email || !regions.length) {
      setMessage("Select at least one region and enter your email.");
      setStatus("error");
      return;
    }
    setStatus("loading");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, regions, species }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Subscribe failed");
      setStatus("success");
      setMessage("You're subscribed! Check your inbox after the next stocking update.");
    } catch (e) {
      setStatus("error");
      setMessage(e instanceof Error ? e.message : "Something went wrong");
    }
  };

  return (
    <PageTransition>
      <div className="flex flex-col gap-6 p-4">
        <div>
          <h1 className="text-xl font-bold">Stocking alerts</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Get emailed when new fish are stocked in your regions. No account required.
          </p>
        </div>

        <section>
          <h2 className="mb-2 text-sm font-medium">Regions</h2>
          <div className="grid grid-cols-2 gap-2">
            {BC_REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => toggle(regions, r, setRegions)}
                className={cn(
                  "rounded-lg border px-3 py-2 text-left text-sm",
                  regions.includes(r)
                    ? "border-primary bg-primary/20 text-foreground"
                    : "border-border bg-card",
                )}
              >
                {r}
              </button>
            ))}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-sm font-medium">Species (optional)</h2>
          <div className="flex flex-wrap gap-2">
            {STOCKING_SPECIES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggle(species, s, setSpecies)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs",
                  species.includes(s)
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border",
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          <h2 className="text-sm font-medium">Email</h2>
          <Input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </section>

        <Button
          className="w-full"
          disabled={status === "loading"}
          onClick={handleSubmit}
        >
          Notify Me
        </Button>

        {message && (
          <p
            className={cn(
              "text-sm",
              status === "error" ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {message}
          </p>
        )}

        <AnimatePresence>
          {status === "success" && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex justify-center py-6"
              aria-hidden
            >
              <motion.svg
                width="80"
                height="60"
                viewBox="0 0 80 60"
                initial={{ y: 0 }}
                animate={{ y: [-8, 0, -4, 0] }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              >
                <ellipse cx="40" cy="35" rx="28" ry="12" fill="#0f4c81" />
                <path
                  d="M12 35 Q40 15 68 35"
                  fill="none"
                  stroke="#3b82f6"
                  strokeWidth="2"
                />
                <circle cx="52" cy="28" r="3" fill="#e8f1fa" />
              </motion.svg>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="text-xs text-muted-foreground">
          Privacy: Your email is the only information we collect. It is used solely
          to send stocking alerts and is never shared. Unsubscribe anytime via the
          link in any email.
        </p>
      </div>
    </PageTransition>
  );
}
