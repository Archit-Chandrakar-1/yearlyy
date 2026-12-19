// Responsibility: the three landing page cards describing what a review tells you.
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./step-cards.module.css";

// Darker shade of the primary green, readable as text on the light card.
const DEEP_GREEN = "#3F7A00";

const svgProps = {
  viewBox: "0 0 140 120",
  fill: "none",
  strokeWidth: 2.5,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  className: "h-32 w-auto",
} as const;

// A year of activity as bars.
function ActivityIllustration() {
  const heights = [28, 46, 36, 78, 54];
  return (
    <svg {...svgProps} stroke="currentColor">
      {heights.map((height, index) => (
        <rect
          key={index}
          x={10 + index * 25}
          y={104 - height}
          width={16}
          height={height}
          rx={4}
          className={styles.bar}
          style={{ animationDelay: `${index * 120}ms` }}
          stroke={index === 3 ? DEEP_GREEN : "currentColor"}
          fill={index === 3 ? "rgb(var(--color-primary) / 0.25)" : "none"}
        />
      ))}
      <path d="M4 112h130" />
    </svg>
  );
}

// Separate causes leading to one outcome.
function CausesIllustration() {
  return (
    <svg {...svgProps} stroke="currentColor">
      <g strokeOpacity={0.55}>
        <path pathLength={1} className={styles.link} d="M24 22C66 22 66 60 100 60" />
        <path pathLength={1} className={styles.link} d="M24 60h76" />
        <path pathLength={1} className={styles.link} d="M24 98c42 0 42-38 76-38" />
      </g>
      <g fill="currentColor" stroke="none">
        <circle cx={20} cy={22} r={7} />
        <circle cx={20} cy={60} r={7} fillOpacity={0.5} />
        <circle cx={20} cy={98} r={7} />
        <circle cx={108} cy={60} r={10} className={styles.pulse} />
      </g>
      <circle cx={108} cy={60} r={22} strokeOpacity={0.55} />
    </svg>
  );
}

// A path that ends at a goal.
function NextStepIllustration() {
  return (
    <svg {...svgProps} stroke="rgb(var(--color-primary))">
      <path
        pathLength={1}
        className={styles.link}
        d="M14 106h34c22 0 22-30 0-30H40c-20 0-20-28 0-28h56"
      />
      <circle cx={14} cy={106} r={6} fill="rgb(var(--color-primary))" />
      <path d="M100 56V12" />
      <path
        className={styles.flag}
        d="M100 12h30l-8 11 8 11h-30z"
        fill="rgb(var(--color-primary) / 0.25)"
      />
    </svg>
  );
}

interface Step {
  title: string;
  description: string;
  illustration: ReactNode;
  cardClass: string;
  labelClass: string;
  descriptionClass: string;
}

const STEPS: Step[] = [
  {
    title: "What happened",
    description: "The moments and patterns that shaped your year.",
    illustration: <ActivityIllustration />,
    cardClass: "border border-subtle bg-light text-dark shadow-dark/20",
    labelClass: "text-[#3F7A00]",
    descriptionClass: "text-dark/70",
  },
  {
    title: "Why it happened",
    description: "The causes behind them, traced to your own data.",
    illustration: <CausesIllustration />,
    cardClass: "bg-primary text-dark shadow-primary/40 lg:translate-y-10",
    labelClass: "text-dark",
    descriptionClass: "text-dark/80",
  },
  {
    title: "What you should do next",
    description: "A clear plan for the year ahead.",
    illustration: <NextStepIllustration />,
    cardClass: "bg-dark text-light shadow-dark/40 lg:translate-y-20",
    labelClass: "text-primary",
    descriptionClass: "text-light/70",
  },
];

function ArrowBadge() {
  return (
    <span
      aria-hidden
      className="absolute -top-11 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full border-[5px] border-background bg-dark text-primary lg:-left-[2.875rem] lg:top-6 lg:translate-x-0"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5 rotate-90 lg:rotate-0"
      >
        <path d="M4 12h16M14 6l6 6-6 6" />
      </svg>
    </span>
  );
}

export function StepCards() {
  return (
    <ol className="mt-20 grid gap-8 sm:mt-28 lg:grid-cols-3 lg:gap-9 lg:pb-20">
      {STEPS.map((step, index) => (
        <li
          key={step.title}
          className={cn(
            "relative rounded-[2.25rem] p-8 shadow-[0_24px_48px_-20px_var(--tw-shadow-color)] sm:p-11",
            step.cardClass,
          )}
        >
          {index > 0 && <ArrowBadge />}
          <p
            className={cn(
              "flex items-center gap-3 text-sm font-bold uppercase tracking-[0.18em]",
              step.labelClass,
            )}
          >
            <span aria-hidden className="h-0.5 w-6 bg-current" />
            Step 0{index + 1}
          </p>
          <div className="mt-12">{step.illustration}</div>
          <h2 className="mt-12 text-4xl font-bold tracking-tight">{step.title}</h2>
          <p className={cn("mt-4 text-lg", step.descriptionClass)}>{step.description}</p>
        </li>
      ))}
    </ol>
  );
}
