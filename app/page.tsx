// Responsibility: landing page. Explains the product and links to project setup.
import Link from "next/link";
import { StepCards } from "@/components/landing/step-cards";
import { PageContainer } from "@/components/layout/page-container";
import { buttonStyles } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <PageContainer>
      <h1 className="max-w-5xl text-display font-semibold">Your year, backed by evidence.</h1>
      <p className="mt-8 max-w-xl text-lg">
        Upload your calendar, journal, expenses or project logs and see what the year was about.
      </p>
      <Link href="/project/new" className={`mt-10 ${buttonStyles}`}>
        Start your review
      </Link>
      <StepCards />
    </PageContainer>
  );
}
