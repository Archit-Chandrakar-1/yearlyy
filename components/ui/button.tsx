// Responsibility: primary button, plus its styles for links that should look like a button.
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const baseStyles =
  "inline-flex items-center justify-center rounded-full px-7 py-3.5 font-medium transition duration-base ease-smooth disabled:cursor-not-allowed disabled:opacity-50";

export const buttonStyles = `${baseStyles} bg-primary text-dark hover:opacity-85`;
export const secondaryButtonStyles = `${baseStyles} border border-dark/25 text-dark hover:bg-dark/5`;

interface ButtonProps extends ComponentProps<"button"> {
  variant?: "primary" | "secondary";
}

export function Button({ className, type = "button", variant = "primary", ...props }: ButtonProps) {
  const styles = variant === "primary" ? buttonStyles : secondaryButtonStyles;
  return <button type={type} className={cn(styles, className)} {...props} />;
}
