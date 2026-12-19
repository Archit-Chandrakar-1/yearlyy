// Responsibility: landing page. Explains the product, how it works and how data is handled.
import { Check } from "lucide-react";
import Link from "next/link";
import { StepCards } from "@/components/landing/step-cards";
import { PageContainer } from "@/components/layout/page-container";
import { buttonStyles, secondaryButtonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const BENEFITS = [
  "Achievements and recurring patterns",
  "Challenges and blind spots",
  "The entries behind every insight",
  "Facts kept apart from AI interpretation",
  "Practical steps for the next 7, 30 and 90 days",
  "Ask-your-year AI assistant",
];

const PRIVACY_POINTS = [
  "AI analysis requires explicit consent",
  "Your information is not shared with other yearlyy users",
  "You can request correction, export or deletion",
];

function CheckList({ items, className }: { items: string[]; className: string }) {
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-lg font-medium">
          <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary">
            <Check className="h-4 w-4" />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function LandingPage() {
  return (
    <main>
      <PageContainer className="space-y-24 sm:space-y-32">
        <section>
          <h1 className="max-w-5xl text-display font-semibold">Your year, backed by evidence.</h1>
          <p className="mt-8 max-w-2xl text-lg">
            Upload your calendar, journal, expenses, project logs or career records. yearlyy uses AI to uncover
            achievements, patterns, challenges and blind spots, shows the entries behind each one, and turns them into
            practical next steps.
          </p>
          <div className="mt-10 flex flex-wrap gap-4">
            <Link href="/project/new" className={buttonStyles}>
              Start your review
            </Link>
            <Link href="/project/sample" className={secondaryButtonStyles}>
              Try with sample data
            </Link>
          </div>
        </section>

        <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-8">
          <h2 id="how-title" className="mb-10 text-title font-semibold">
            How yearlyy works
          </h2>
          <StepCards />
        </section>

        <section id="product" aria-labelledby="product-title" className="scroll-mt-8">
          <h2 id="product-title" className="text-title font-semibold">
            What you get
          </h2>
          <CheckList items={BENEFITS} className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" />
        </section>

        <Card className="sm:!p-12">
          <section aria-labelledby="privacy-title" className="grid gap-10 lg:grid-cols-2">
            <div>
              <h2 id="privacy-title" className="text-title font-semibold">
                Your data deserves context and control.
              </h2>
              <p className="mt-6 text-lg text-dark/80">
                yearlyy sends only the information required to generate your review. Recognised sensitive details are
                redacted before AI analysis. You choose which columns to keep, and can ask us to withdraw consent or delete your data.
              </p>
              <Link href="/privacy" className="mt-6 inline-block font-medium underline underline-offset-4">
                Read the Privacy Notice
              </Link>
            </div>
            <CheckList items={PRIVACY_POINTS} className="space-y-5 lg:self-center" />
          </section>
        </Card>
      </PageContainer>
    </main>
  );
}
