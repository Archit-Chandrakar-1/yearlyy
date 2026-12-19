// Responsibility: announces a failed request, with an optional retry.
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card role="alert" className="space-y-4 !border-dark/40">
      <p>
        <strong className="font-semibold">That didn’t work.</strong> {message}
      </p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Card>
  );
}
