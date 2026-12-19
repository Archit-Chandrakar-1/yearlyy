// Responsibility: Career Year-in-Review page.
import type { Metadata } from "next";
import { CareerView } from "@/components/career/career-view";

export const metadata: Metadata = { title: "Career Review" };

export default function CareerPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-title font-semibold">Your career year in review</h1>
        <p className="mt-3 max-w-2xl text-lg text-dark/75">
          What the year shows, what it only suggests, and what to work on next.
        </p>
      </div>
      <CareerView />
    </div>
  );
}
