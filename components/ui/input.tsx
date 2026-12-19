// Responsibility: styled text input. Callers must provide a label.
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn("w-full rounded-2xl border border-dark/50 bg-light px-4 py-3", className)}
      {...props}
    />
  );
}
