// Responsibility: primary button, plus its styles for links that should look like a button.
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonStyles =
  "inline-flex items-center justify-center rounded-full bg-primary px-7 py-3.5 font-medium text-dark transition-opacity duration-base ease-smooth hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-50";

export function Button({ className, type = "button", ...props }: ComponentProps<"button">) {
  return <button type={type} className={cn(buttonStyles, className)} {...props} />;
}
