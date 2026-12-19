// Responsibility: exposes the design tokens in app/globals.css as Tailwind utilities.
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: "rgb(var(--color-primary) / <alpha-value>)",
        dark: "rgb(var(--color-dark) / <alpha-value>)",
        light: "rgb(var(--color-light) / <alpha-value>)",
        background: "rgb(var(--color-background) / <alpha-value>)",
      },
      borderColor: { subtle: "var(--border-subtle)" },
      borderRadius: { card: "var(--radius-card)" },
      fontFamily: { sans: ["var(--font-sans)"] },
      fontSize: {
        display: ["var(--text-display)", { lineHeight: "0.95", letterSpacing: "-0.04em" }],
        title: ["var(--text-title)", { lineHeight: "1.05", letterSpacing: "-0.03em" }],
      },
      transitionDuration: { base: "var(--duration-base)" },
      transitionTimingFunction: { smooth: "var(--ease-smooth)" },
    },
  },
  plugins: [],
};

export default config;
