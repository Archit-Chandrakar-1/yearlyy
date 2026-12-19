"use client";
// Responsibility: accessible side panel. The native modal <dialog> traps focus, closes on Escape
// and returns focus to the control that opened it.
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Open while mounted: render it conditionally. */
export function Modal({ title, onClose, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => dialogRef.current?.showModal(), []);

  // Closing the element itself, before React removes it, is what returns focus to the opener.
  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && close()}
      className="!my-0 ml-auto mr-0 h-dvh max-h-none w-full max-w-lg border-l border-subtle bg-light p-0 text-dark backdrop:bg-dark/45"
    >
      <div className="min-h-full p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors duration-base ease-smooth hover:bg-dark/5"
          >
            <X aria-hidden className="h-6 w-6" />
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </dialog>
  );
}
