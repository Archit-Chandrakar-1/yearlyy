// Responsibility: project setup page.
import type { Metadata } from "next";
import { PageContainer } from "@/components/layout/page-container";
import { ProjectSetupForm } from "@/components/project/project-setup-form";
import { requirePageOwner } from "@/lib/ownership";

export const metadata: Metadata = { title: "New review" };

export default async function NewProjectPage() {
  await requirePageOwner();
  return (
    <PageContainer>
      <h1 className="text-title font-semibold">Set up your review</h1>
      <div className="mt-10">
        <ProjectSetupForm />
      </div>
    </PageContainer>
  );
}
