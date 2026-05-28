import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        outline: "text-foreground border-border",
        stale: "border-amber-500/50 bg-amber-500/10 text-amber-400",
        encounterVeryHigh:
          "border-emerald-500/50 bg-emerald-500/15 text-emerald-400",
        encounterHigh: "border-green-500/40 bg-green-500/10 text-green-400",
        encounterMedium: "border-sky-500/40 bg-sky-500/10 text-sky-400",
        encounterLow: "border-amber-500/40 bg-amber-500/10 text-amber-400",
        encounterRare: "border-muted-foreground/30 bg-muted text-muted-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
