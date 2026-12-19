// Responsibility: public, shareable year-in-review story. Must only ever show published data.
import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/page-container";
import { ReviewStory } from "@/components/review/review-story";

// Reviews are for people with the link, not for search engines.
export const metadata: Metadata = {
  title: "Year in review",
  robots: { index: false, follow: false },
};

export default function ReviewPage() {
  return (
    <PageContainer>
      <h1 className="mb-10 text-title font-semibold">Year in review</h1>
      <ReviewStory />
    </PageContainer>
  );
}
