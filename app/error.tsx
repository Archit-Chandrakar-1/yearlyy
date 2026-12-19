"use client";
// Responsibility: error boundary for unexpected rendering errors, with a retry.
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";

export default function ErrorPage() {
  return (
    <PageContainer>
      <div role="alert" className="space-y-6">
        <h1 className="text-title font-semibold">Something went wrong</h1>
        {/* A reload, because resetting alone would show the same failed result from the server again. */}
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </div>
    </PageContainer>
  );
}
