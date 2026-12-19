// Responsibility: first page after logging in. Lists the user's own reviews.
import type { Metadata } from "next";
import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { buttonStyles, secondaryButtonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requirePageOwner } from "@/lib/ownership";
import { listProjects } from "@/lib/projects";

export const metadata: Metadata = { title: "Your reviews" };

export default async function DashboardPage() {
  const owner = await requirePageOwner();
  const projects = await listProjects(owner);

  return (
    <PageContainer>
      <div className="flex flex-wrap items-center justify-between gap-6">
        <h1 className="text-title font-semibold">Your reviews</h1>
        {projects.length > 0 && (
          <Link href="/project/new" className={buttonStyles}>
            New review
          </Link>
        )}
      </div>
      <div className="mt-10">
        {projects.length === 0 ? (
          <div className="space-y-6">
            <EmptyState
              title="Create your first review"
              message="Name it and pick a year, then add your calendar, journal, expenses or project logs."
              action={{ href: "/project/new", label: "Start your review" }}
            />
            <Link href="/project/sample" className={secondaryButtonStyles}>
              Try with sample data
            </Link>
          </div>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map(({ id, title, year }) => (
              <li key={id}>
                <Link
                  href={`/project/${id}/dashboard`}
                  className="block h-full rounded-card border border-subtle bg-light p-6 transition-colors duration-base ease-smooth hover:border-dark/40 sm:p-8"
                >
                  <span className="text-dark/75">{year}</span>
                  <span className="mt-2 block break-words text-2xl font-semibold tracking-tight">{title}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageContainer>
  );
}
