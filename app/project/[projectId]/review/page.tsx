// Responsibility: owner's preview of the year-in-review story, with sharing controls.
// The public version is app/review/[shareId]/page.tsx.
import type { Metadata } from "next";
import { ReviewStory } from "@/components/review/review-story";
import { ShareControls } from "@/components/review/share-controls";

export const metadata: Metadata = { title: "My Review" };

export default function MyReviewPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Your year in review</h1>
      <ReviewStory />
      <ShareControls />
    </div>
  );
}
