// Responsibility: insights page: patterns, achievements, challenges and blind spots.
import type { Metadata } from "next";
import { EvidenceDrawer } from "@/components/dashboard/evidence-drawer";
import { InsightCard } from "@/components/dashboard/insight-card";

export const metadata: Metadata = { title: "Insights" };

export default function InsightsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Your insights</h1>
      <InsightCard />
      <EvidenceDrawer />
    </div>
  );
}
