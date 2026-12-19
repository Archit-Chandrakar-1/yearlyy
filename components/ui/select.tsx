// Responsibility: styled native select. Callers must provide a label.
import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";

export function Select(props: ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select
        className="w-full cursor-pointer appearance-none rounded-2xl border border-dark/50 bg-light py-3 pl-4 pr-10"
        {...props}
      />
      <ChevronDown aria-hidden className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2" />
    </span>
  );
}
