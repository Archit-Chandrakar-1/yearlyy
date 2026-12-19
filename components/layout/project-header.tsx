"use client";
// Responsibility: top bar of the project area: page title, review year and main action.
import { ChevronDown, Sparkles } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MobileNavigation } from "@/components/layout/mobile-navigation";
import { getProjectPageTitle } from "@/components/layout/project-navigation";
import { Button } from "@/components/ui/button";

const REVIEW_YEARS = [2026, 2025, 2024, 2023, 2022];

export function ProjectHeader({ projectId }: { projectId: string }) {
  const title = getProjectPageTitle(usePathname());
  // Local until project data is connected.
  const [year, setYear] = useState(REVIEW_YEARS[0]);
  const hasUploadedData = false;

  return (
    <header className="flex h-20 shrink-0 items-center gap-2 border-b border-subtle px-3 sm:gap-4 sm:px-8">
      <MobileNavigation projectId={projectId} />
      <p className="min-w-0 flex-1 truncate text-lg font-semibold tracking-tight sm:text-2xl">{title}</p>

      <div className="relative shrink-0">
        <select
          aria-label="Review year"
          value={year}
          onChange={(event) => setYear(Number(event.target.value))}
          className="h-11 cursor-pointer appearance-none rounded-full border border-subtle bg-light pl-4 pr-9 font-medium transition-colors duration-base ease-smooth hover:border-dark/40"
        >
          {REVIEW_YEARS.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 top-3.5 h-4 w-4" />
      </div>

      <span id="generate-review-hint" className="hidden text-sm text-dark/70 xl:block">
        Upload data first
      </span>
      <Button
        disabled={!hasUploadedData}
        aria-describedby="generate-review-hint"
        title="Upload data first"
        className="h-11 shrink-0 gap-2 !px-3 !py-0 sm:!px-5"
      >
        <Sparkles aria-hidden className="h-5 w-5" />
        <span className="sr-only sm:not-sr-only">Generate Review</span>
      </Button>
    </header>
  );
}
