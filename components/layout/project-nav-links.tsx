"use client";
// Responsibility: renders the project navigation items and marks the active page. Shared by
// the desktop sidebar and the mobile drawer.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { getProjectSegment, PROJECT_NAV_ITEMS } from "@/components/layout/project-navigation";
import { cn } from "@/lib/utils";

interface ProjectNavLinksProps {
  projectId: string;
  /** Shows icons only. Labels stay available to screen readers and as tooltips. */
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function ProjectNavLinks({ projectId, collapsed = false, onNavigate }: ProjectNavLinksProps) {
  const activeSegment = getProjectSegment(usePathname());

  return (
    <nav aria-label="Project">
      <ul className="space-y-1.5">
        {PROJECT_NAV_ITEMS.map(({ segment, label, icon: Icon }) => {
          const isActive = segment === activeSegment;
          return (
            <li key={segment}>
              <Link
                href={`/project/${projectId}/${segment}`}
                aria-current={isActive ? "page" : undefined}
                title={collapsed ? label : undefined}
                onClick={onNavigate}
                className={cn(
                  "group flex h-12 items-center gap-3 overflow-hidden rounded-2xl px-3.5 transition-colors duration-base ease-smooth",
                  isActive ? "bg-primary font-semibold text-dark" : "text-dark/75 hover:bg-dark/5 hover:text-dark",
                )}
              >
                <Icon
                  aria-hidden
                  className="h-5 w-5 shrink-0 transition-transform duration-base ease-smooth group-hover:scale-110"
                />
                <span
                  className={cn(
                    "whitespace-nowrap transition-opacity duration-base ease-smooth",
                    collapsed && "opacity-0",
                  )}
                >
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
