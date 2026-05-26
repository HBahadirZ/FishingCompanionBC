"use client";

import { useEffect } from "react";
import { motion, useSpring, useTransform } from "framer-motion";
import { gaugeSpring } from "@/lib/motion";
import { scoreColor, scoreLabel } from "@/lib/scoring";

interface ScoreGaugeProps {
  score: number;
}

export function ScoreGauge({ score }: ScoreGaugeProps) {
  const spring = useSpring(0, gaugeSpring);
  const display = useTransform(spring, (v) => Math.round(v));
  const color = scoreColor(score);
  const label = scoreLabel(score);
  const circumference = 2 * Math.PI * 54;
  const offset = circumference - (score / 100) * circumference;

  useEffect(() => {
    spring.set(score);
  }, [score, spring]);

  return (
    <div className="flex flex-col items-center py-4">
      <div className="relative h-36 w-36">
        <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="var(--muted)"
            strokeWidth="10"
          />
          <motion.circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={gaugeSpring}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span className="text-3xl font-bold" style={{ color }}>
            {display}
          </motion.span>
          <span className="text-xs text-muted-foreground">/ 100</span>
        </div>
      </div>
      <p className="mt-2 text-lg font-semibold" style={{ color }}>
        {label}
      </p>
    </div>
  );
}
