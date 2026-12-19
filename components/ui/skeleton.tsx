// Responsibility: decorative loading placeholder block.
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-card bg-dark/10", className)} />;
}
