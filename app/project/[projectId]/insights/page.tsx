// Responsibility: insights page: patterns, achievements, challenges and blind spots.
import type { Metadata } from "next";
import { InsightsView } from "@/components/dashboard/insights-view";

export const metadata: Metadata = { title: "Insights" };

export default function InsightsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Your insights</h1>
      <InsightsView />
    </div>
  );
}
