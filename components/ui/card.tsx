// Responsibility: rounded surface with a subtle border, used to group content.
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("rounded-card border border-subtle bg-light p-6 sm:p-8", className)}
      {...props}
    />
  );
}
