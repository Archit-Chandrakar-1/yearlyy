// Responsibility: analysis processing page. Will start the analysis, show its state, and
// continue to the dashboard or offer a retry.
import type { Metadata } from "next";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "Analysing" };

export default function AnalysingPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Analysing your year</h1>
      <Card>Analysis progress placeholder</Card>
    </div>
  );
}
