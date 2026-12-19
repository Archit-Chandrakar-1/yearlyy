"use client";
// Responsibility: menu button and slide-out navigation drawer for small screens. The native
// modal <dialog> traps focus, closes on Escape and returns focus to the menu button.
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { AccountMenu } from "@/components/auth/account-menu";
import { Logo } from "@/components/layout/logo";
import { ProjectNavLinks } from "@/components/layout/project-nav-links";
import { cn } from "@/lib/utils";
import styles from "./mobile-navigation.module.css";

const iconButton =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors duration-base ease-smooth hover:bg-dark/5";

export function MobileNavigation({ projectId, email }: { projectId: string; email: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const close = () => dialogRef.current?.close();

  // An open modal blocks the page behind it, so close it when the desktop sidebar takes over.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) dialogRef.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label="Open navigation"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
        className={iconButton}
      >
        <Menu aria-hidden className="h-6 w-6" />
      </button>

      <dialog
        ref={dialogRef}
        aria-label="Navigation"
        // The inner panel fills the dialog, so only backdrop clicks target the dialog itself.
        onClick={(event) => event.target === event.currentTarget && close()}
        className={cn(
          "m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-subtle bg-light p-0 text-dark",
          styles.drawer,
        )}
      >
        <div className="flex h-full flex-col overflow-y-auto px-4 pb-6">
          <div className="flex h-20 shrink-0 items-center justify-between">
            <Link href="/dashboard" onClick={close} className="px-3.5">
              <Logo className="h-9 w-auto" />
            </Link>
            <button type="button" aria-label="Close navigation" onClick={close} className={iconButton}>
              <X aria-hidden className="h-6 w-6" />
            </button>
          </div>
          <div className="py-4">
            <ProjectNavLinks projectId={projectId} onNavigate={close} />
          </div>
          <AccountMenu email={email} className="mt-auto shrink-0 flex-col items-stretch border-t border-subtle pt-4" />
        </div>
      </dialog>
    </div>
  );
}
