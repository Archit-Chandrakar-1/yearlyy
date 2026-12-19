"use client";
// Responsibility: shows who is logged in, with a logout button.
import { LogOut } from "lucide-react";
import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

interface AccountMenuProps {
  email: string;
  /** Shows only the logout icon, for the collapsed sidebar. */
  collapsed?: boolean;
  className?: string;
}

export function AccountMenu({ email, collapsed = false, className }: AccountMenuProps) {
  const [status, setStatus] = useState<"idle" | "busy" | "failed">("idle");

  async function logOut() {
    setStatus("busy");
    try {
      // Ends the session in this browser only, not on the user's other devices.
      const { error } = await createBrowserSupabaseClient().auth.signOut({ scope: "local" });
      if (error) throw error;
      // A full page load, so no private data stays in memory.
      window.location.replace("/login");
    } catch {
      setStatus("failed");
    }
  }

  const label = status === "busy" ? "Logging out…" : "Log out";
  return (
    <div className={cn("flex min-w-0 items-center gap-2", className)}>
      {!collapsed && (
        <p title={email} className="min-w-0 flex-1 truncate px-3 text-sm text-dark/75">
          <span className="sr-only">Logged in as </span>
          {email}
        </p>
      )}
      <button
        type="button"
        onClick={logOut}
        disabled={status === "busy"}
        title={collapsed ? `Log out ${email}` : undefined}
        className="flex h-11 shrink-0 items-center gap-2 rounded-2xl px-3 font-medium transition-colors duration-base ease-smooth hover:bg-dark/5 disabled:opacity-50"
      >
        <LogOut aria-hidden className="h-5 w-5" />
        <span className={cn(collapsed && "sr-only")}>{label}</span>
      </button>
      <span role="alert" className={cn("text-sm", collapsed && "sr-only")}>
        {status === "failed" && "Couldn’t log out. Try again."}
      </span>
    </div>
  );
}
