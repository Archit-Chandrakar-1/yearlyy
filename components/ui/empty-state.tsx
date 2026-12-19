// Responsibility: explains why a page has nothing to show and links to the next step.
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface EmptyStateProps {
  title: string;
  message: string;
  action: { href: string; label: string };
}

export function EmptyState({ title, message, action }: EmptyStateProps) {
  return (
    <Card>
      <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-2 max-w-xl text-dark/75">{message}</p>
      <Link href={action.href} className={`mt-6 ${buttonStyles}`}>
        {action.label}
      </Link>
    </Card>
  );
}
