// Responsibility: project home page: the year's insights, then the career action plan.
import type { Metadata } from "next";
import { CareerPlanSection } from "@/components/career-plan/career-plan-section";
import { InsightsView } from "@/components/dashboard/insights-view";

export const metadata: Metadata = { title: "Home" };

export default function DashboardPage() {
  return (
    <div className="space-y-12">
      <div className="space-y-6">
        <h1 className="text-title font-semibold">Your year at a glance</h1>
        <InsightsView />
      </div>
      <CareerPlanSection />
    </div>
  );
}
