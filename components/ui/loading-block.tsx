// Responsibility: loading placeholder that is also announced to screen readers.
import { Skeleton } from "@/components/ui/skeleton";

export function LoadingBlock({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">{label}</span>
      <Skeleton className="h-40" />
      <Skeleton className="h-40" />
    </div>
  );
}
