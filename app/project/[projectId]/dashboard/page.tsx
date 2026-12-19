// Responsibility: project home page: yearly overview, analysis status and highlights.
import type { Metadata } from "next";
import { CategoryChart } from "@/components/dashboard/category-chart";
import { MonthlyTimeline } from "@/components/dashboard/monthly-timeline";
import { OverviewCards } from "@/components/dashboard/overview-cards";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Home" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Your year at a glance</h1>
      <OverviewCards />
      <Card>Analysis status placeholder</Card>
      <div className="grid gap-6 md:grid-cols-2">
        <MonthlyTimeline />
        <CategoryChart />
      </div>
    </div>
  );
}
