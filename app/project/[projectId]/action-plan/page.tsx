// Responsibility: next-year action plan page.
import type { Metadata } from "next";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Action Plan" };

export default function ActionPlanPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Plan next year</h1>
      <Card>Action plan placeholder</Card>
    </div>
  );
}
