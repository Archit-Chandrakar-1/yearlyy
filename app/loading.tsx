// Responsibility: fallback shown while a route segment loads.
import { PageContainer } from "@/components/layout/page-container";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageContainer>
      <div role="status" className="space-y-6">
        <span className="sr-only">Loading</span>
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    </PageContainer>
  );
}
