"use client";
// Responsibility: a button that asks for confirmation in place before doing something that
// cannot be undone.
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

interface ConfirmButtonProps {
  label: string;
  /** Added to the label for screen readers, when several buttons share the same label. */
  subject?: string;
  question: string;
  confirmLabel: string;
  disabled?: boolean;
  className?: string;
  onConfirm: () => void;
}

export function ConfirmButton({
  label,
  subject,
  question,
  confirmLabel,
  disabled,
  className,
  onConfirm,
}: ConfirmButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  function cancel() {
    setIsAsking(false);
    // The original button is back after the next render.
    requestAnimationFrame(() => wrapperRef.current?.querySelector("button")?.focus());
  }

  return (
    <div ref={wrapperRef}>
      {isAsking ? (
        <div
          role="group"
          aria-label={question}
          onKeyDown={(event) => event.key === "Escape" && cancel()}
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-dark/40 px-4 py-3"
        >
          <p className="basis-full text-sm font-medium">{question}</p>
          <Button
            variant="secondary"
            // Starting on the safe choice means a double press cannot confirm by accident.
            autoFocus
            onClick={cancel}
            className={className}
          >
            Keep it
          </Button>
          <Button
            disabled={disabled}
            onClick={() => {
              setIsAsking(false);
              onConfirm();
            }}
            className={className}
          >
            {confirmLabel}
          </Button>
        </div>
      ) : (
        <Button variant="secondary" disabled={disabled} onClick={() => setIsAsking(true)} className={className}>
          {label}
          {subject && <span className="sr-only"> {subject}</span>}
        </Button>
      )}
    </div>
  );
}
