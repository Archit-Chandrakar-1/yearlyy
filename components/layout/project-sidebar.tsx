"use client";
// Responsibility: collapsible desktop sidebar. Small screens use mobile-navigation.tsx.
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AccountMenu } from "@/components/auth/account-menu";
import { Logo } from "@/components/layout/logo";
import { ProjectNavLinks } from "@/components/layout/project-nav-links";
import { cn } from "@/lib/utils";

export function ProjectSidebar({ projectId, email }: { projectId: string; email: string }) {
  const [collapsed, setCollapsed] = useState(false);
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <aside
      id="project-sidebar"
      className={cn(
        "hidden shrink-0 flex-col border-r border-subtle bg-light transition-[width] duration-base ease-smooth lg:flex",
        collapsed ? "w-20" : "w-64",
      )}
    >
      <div className={cn("flex h-20 shrink-0 items-center px-4", collapsed ? "justify-center" : "justify-between")}>
        {!collapsed && (
          <Link href="/dashboard" className="px-3.5">
            <Logo className="h-9 w-auto" />
          </Link>
        )}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          aria-controls="project-sidebar"
          className="flex h-11 w-11 items-center justify-center rounded-2xl text-dark/75 transition-colors duration-base ease-smooth hover:bg-dark/5 hover:text-dark"
        >
          <ToggleIcon aria-hidden className="h-5 w-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-4 py-4">
        <ProjectNavLinks projectId={projectId} collapsed={collapsed} />
      </div>
      <AccountMenu
        email={email}
        collapsed={collapsed}
        className={cn("shrink-0 flex-col border-t border-subtle p-4", !collapsed && "items-stretch")}
      />
    </aside>
  );
}
