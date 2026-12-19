// Responsibility: analysis page: consent, progress, and the way on to the insights.
import type { Metadata } from "next";
import { AnalysisRunner } from "@/components/analysis/analysis-runner";

export const metadata: Metadata = { title: "Analysis" };

export default function AnalysingPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Analyse your year</h1>
      <AnalysisRunner />
    </div>
  );
}
