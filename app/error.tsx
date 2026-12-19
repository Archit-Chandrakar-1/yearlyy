"use client";
// Responsibility: error boundary for unexpected rendering errors, with a retry.
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <PageContainer>
      <div role="alert" className="space-y-6">
        <h1 className="text-title font-semibold">Something went wrong</h1>
        <Button onClick={reset}>Try again</Button>
      </div>
    </PageContainer>
  );
}
