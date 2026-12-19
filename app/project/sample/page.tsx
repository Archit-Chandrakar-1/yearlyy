// Responsibility: lets a logged-in user try yearlyy with made-up data.
import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/page-container";
import { SampleStarter } from "@/components/project/sample-starter";
import { requirePageOwner } from "@/lib/ownership";

export const metadata: Metadata = { title: "Sample data" };

export default async function SampleProjectPage() {
  await requirePageOwner();
  return (
    <PageContainer>
      <h1 className="text-title font-semibold">Try with sample data</h1>
      <p className="mb-10 mt-6 max-w-2xl text-lg">
        This creates a review in your account with about 50 made-up entries from 2026: a calendar, expenses, a journal
        and projects. Nothing is sent to Google Gemini until you agree on the next page.
      </p>
      <SampleStarter />
    </PageContainer>
  );
}
