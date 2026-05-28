"use client";

import Image from "next/image";
import { useState } from "react";
import {
  getSpeciesImageSrc,
  SPECIES_IMAGE_FALLBACK,
} from "@/lib/constants/species-images";
import type { FishGuideSpeciesEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

interface SpeciesPickerGridProps {
  species: FishGuideSpeciesEntry[];
  isLoading: boolean;
  onSelect: (name: string) => void;
}

function SpeciesTile({
  name,
  onSelect,
}: {
  name: string;
  onSelect: () => void;
}) {
  const [src, setSrc] = useState(getSpeciesImageSrc(name));

  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex flex-col gap-2 text-left transition-opacity hover:opacity-90"
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-border bg-muted/80">
        <div className="absolute inset-2">
          <Image
            src={src}
            alt={name}
            fill
            className="object-contain"
            sizes="(max-width: 640px) 33vw, 25vw"
            onError={() => setSrc(SPECIES_IMAGE_FALLBACK)}
          />
        </div>
      </div>
      <span
        className={cn(
          "line-clamp-2 text-center text-xs font-medium leading-tight",
          "sm:text-sm",
        )}
      >
        {name}
      </span>
    </button>
  );
}

export function SpeciesPickerGrid({
  species,
  isLoading,
  onSelect,
}: SpeciesPickerGridProps) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <div className="skeleton-shimmer aspect-square w-full rounded-xl" />
            <div className="skeleton-shimmer mx-auto h-4 w-3/4 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (species.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No species match your search.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
      {species.map((s) => (
        <SpeciesTile
          key={s.name}
          name={s.name}
          onSelect={() => onSelect(s.name)}
        />
      ))}
    </div>
  );
}
