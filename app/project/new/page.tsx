// Responsibility: project setup page. Will collect title, year, focus and goals, create the
// project, save its owner token and continue to the upload page.
import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/page-container";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = { title: "New review" };

export default function NewProjectPage() {
  return (
    <PageContainer>
      <h1 className="text-title font-semibold">Set up your review</h1>
      <Card className="mt-10">Project setup form placeholder</Card>
    </PageContainer>
  );
}
