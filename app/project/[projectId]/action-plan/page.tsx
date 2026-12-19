// Responsibility: next-year action plan page.
import type { Metadata } from "next";
import { ActionPlanView } from "@/components/action-plan/action-plan-view";

export const metadata: Metadata = { title: "Action Plan" };

export default function ActionPlanPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="max-w-4xl text-title font-semibold">Your next year, built from evidence.</h1>
        <p className="mt-3 max-w-2xl text-lg text-dark/75">
          Recommendations based only on the year you uploaded, with the entries behind each one.
        </p>
      </div>
      <ActionPlanView />
    </div>
  );
}
