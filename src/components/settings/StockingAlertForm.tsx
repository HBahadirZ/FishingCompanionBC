"use client";

import { useState } from "react";
import { BC_REGIONS } from "@/lib/constants/regions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const selectClassName =
  "flex h-10 w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

export function StockingAlertForm() {
  const [expanded, setExpanded] = useState(false);
  const [email, setEmail] = useState("");
  const [region, setRegion] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");

  const handleSubmit = async () => {
    if (!email || !region) {
      setMessage("Enter your email and select a region.");
      setStatus("error");
      return;
    }
    setStatus("loading");
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, regions: [region] }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Subscribe failed");
      setStatus("success");
      setMessage("You're subscribed.");
    } catch (e) {
      setStatus("error");
      setMessage(e instanceof Error ? e.message : "Something went wrong");
    }
  };

  return (
    <section className="space-y-3">
      {!expanded ? (
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => setExpanded(true)}
        >
          Create stocking alert
        </Button>
      ) : (
        <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <Input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <select
            className={selectClassName}
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            <option value="">Select region</option>
            {BC_REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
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
        </div>
      )}
    </section>
  );
}
