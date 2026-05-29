"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { getTideHeightAtTime } from "@/lib/scoring";
import type { TideEvent } from "@/lib/types";

const WIDTH = 320;
const HEIGHT = 140;
const PAD_LEFT = 12;
const PAD_RIGHT = 12;
const PAD_TOP = 32;
const PAD_BOTTOM = 32;
const PLOT_W = WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_H = HEIGHT - PAD_TOP - PAD_BOTTOM;

interface TideChartProps {
  events: TideEvent[];
}

interface HoverState {
  time: Date;
  height: number;
  x: number;
  y: number;
}

function getWindowStart(): Date {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return start;
}

function filterEvents24h(events: TideEvent[], windowStart: Date): TideEvent[] {
  const windowEnd = windowStart.getTime() + 24 * 60 * 60 * 1000;
  return [...events]
    .sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())
    .filter((e) => {
      const t = new Date(e.time).getTime();
      return t >= windowStart.getTime() && t <= windowEnd;
    });
}

function timeToX(time: Date, windowStart: Date): number {
  const windowEnd = windowStart.getTime() + 24 * 60 * 60 * 1000;
  const progress =
    (time.getTime() - windowStart.getTime()) / (windowEnd - windowStart.getTime());
  return PAD_LEFT + progress * PLOT_W;
}

function xToTime(x: number, windowStart: Date): Date {
  const windowEnd = windowStart.getTime() + 24 * 60 * 60 * 1000;
  const progress = Math.max(0, Math.min(1, (x - PAD_LEFT) / PLOT_W));
  return new Date(windowStart.getTime() + progress * (windowEnd - windowStart.getTime()));
}

function heightToY(height: number, minH: number, maxH: number): number {
  const range = maxH - minH || 1;
  const paddedMin = minH - range * 0.08;
  const paddedMax = maxH + range * 0.08;
  const paddedRange = paddedMax - paddedMin;
  return PAD_TOP + PLOT_H - ((height - paddedMin) / paddedRange) * PLOT_H;
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit" });
}

function interpolateHeight(events: TideEvent[], at: Date): number | null {
  const height = getTideHeightAtTime(events, at);
  if (height != null) return height;

  const sorted = [...events].sort(
    (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime(),
  );
  if (!sorted.length) return null;

  const t = at.getTime();
  const firstT = new Date(sorted[0].time).getTime();
  const lastT = new Date(sorted[sorted.length - 1].time).getTime();
  if (t <= firstT) return sorted[0].height;
  if (t >= lastT) return sorted[sorted.length - 1].height;
  return null;
}

export function TideChart({ events }: TideChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  const windowStart = useMemo(() => getWindowStart(), []);

  const inWindow = useMemo(
    () => filterEvents24h(events, windowStart),
    [events, windowStart],
  );

  const { pathD, fillD, minH, maxH } = useMemo(() => {
    if (inWindow.length < 2) {
      return { pathD: "", fillD: "", minH: 0, maxH: 1 };
    }
    const minH = Math.min(...inWindow.map((e) => e.height));
    const maxH = Math.max(...inWindow.map((e) => e.height));

    const pts = inWindow.map((e) => {
      const x = timeToX(new Date(e.time), windowStart);
      const y = heightToY(e.height, minH, maxH);
      return { x, y };
    });

    const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const baseline = PAD_TOP + PLOT_H;
    const fillD = `${line} L${pts[pts.length - 1].x.toFixed(1)},${baseline} L${pts[0].x.toFixed(1)},${baseline} Z`;

    return { pathD: line, fillD, minH, maxH };
  }, [inWindow, windowStart]);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const svg = svgRef.current;
      if (!svg || inWindow.length < 2) return;

      const rect = svg.getBoundingClientRect();
      const x = ((clientX - rect.left) / rect.width) * WIDTH;
      const clampedX = Math.max(PAD_LEFT, Math.min(PAD_LEFT + PLOT_W, x));
      const time = xToTime(clampedX, windowStart);
      const height = interpolateHeight(events, time);
      if (height == null) return;

      setHover({
        time,
        height,
        x: clampedX,
        y: heightToY(height, minH, maxH),
      });
    },
    [events, inWindow.length, minH, maxH, windowStart],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<SVGRectElement>) => {
      updateFromClientX(e.clientX);
    },
    [updateFromClientX],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<SVGRectElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
    },
    [updateFromClientX],
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<SVGRectElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }, []);

  const clearHover = useCallback(() => setHover(null), []);

  if (inWindow.length < 2) {
    return (
      <p className="text-sm text-muted-foreground">Not enough tide data for today.</p>
    );
  }

  const tooltipLeft = hover ? `${(hover.x / WIDTH) * 100}%` : "0%";

  return (
    <div className="relative touch-none">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full select-none"
        aria-label="24 hour tide chart"
      >
        <defs>
          <linearGradient id="tideFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <line
          x1={PAD_LEFT}
          y1={PAD_TOP + PLOT_H}
          x2={PAD_LEFT + PLOT_W}
          y2={PAD_TOP + PLOT_H}
          stroke="var(--border)"
          strokeWidth="1"
        />

        <motion.path
          d={fillD}
          fill="url(#tideFill)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8 }}
        />
        <motion.path
          d={pathD}
          fill="none"
          stroke="#3b82f6"
          strokeWidth="2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.2 }}
        />

        {inWindow.map((e) => {
          const x = timeToX(new Date(e.time), windowStart);
          const y = heightToY(e.height, minH, maxH);
          const isHigh = e.type === "high";
          const labelY = isHigh ? y - 18 : y + 12;
          const heightY = isHigh ? y - 8 : y + 22;

          return (
            <g key={e.time} pointerEvents="none">
              <circle
                cx={x}
                cy={y}
                r={4}
                fill={isHigh ? "#2563eb" : "#60a5fa"}
                stroke="white"
                strokeWidth="1.5"
              />
              <text
                x={x}
                y={labelY}
                textAnchor="middle"
                className="fill-foreground font-medium"
                fontSize="8"
              >
                {isHigh ? "High" : "Low"}
              </text>
              <text
                x={x}
                y={heightY}
                textAnchor="middle"
                className="fill-foreground"
                fontSize="9"
                fontWeight="600"
              >
                {e.height.toFixed(1)} m
              </text>
            </g>
          );
        })}

        {hover && (
          <g pointerEvents="none">
            <line
              x1={hover.x}
              y1={PAD_TOP}
              x2={hover.x}
              y2={PAD_TOP + PLOT_H}
              stroke="#3b82f6"
              strokeWidth="1"
              strokeDasharray="4 3"
              opacity={0.7}
            />
            <circle
              cx={hover.x}
              cy={hover.y}
              r={5}
              fill="#2563eb"
              stroke="white"
              strokeWidth="2"
            />
          </g>
        )}

        <rect
          x={PAD_LEFT}
          y={PAD_TOP}
          width={PLOT_W}
          height={PLOT_H}
          fill="transparent"
          className="cursor-crosshair"
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={clearHover}
        />
      </svg>

      {hover && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium shadow-sm"
          style={{ left: tooltipLeft }}
        >
          <span className="text-foreground">{formatTime(hover.time)}</span>
          <span className="mx-1 text-muted-foreground">·</span>
          <span className="text-foreground">{hover.height.toFixed(1)} m</span>
        </div>
      )}

      <p className="mt-2 text-center text-[10px] text-muted-foreground">
        Hover or tap the chart to inspect tide level
      </p>
    </div>
  );
}
