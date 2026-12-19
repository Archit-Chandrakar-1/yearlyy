// Responsibility: the four landing page cards explaining how yearlyy works.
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

// A record with the line that supports an insight marked.
function EvidenceIllustration() {
  return (
    <svg {...svgProps} stroke="currentColor">
      <rect x={22} y={10} width={78} height={100} rx={10} />
      <path strokeOpacity={0.55} d="M38 34h46M38 82h30" />
      <path pathLength={1} className={styles.link} strokeWidth={8} stroke="rgb(var(--color-primary))" d="M40 58h42" />
      <circle cx={104} cy={86} r={18} fill="rgb(var(--color-light))" />
      <path d="m96 86 6 6 11-12" />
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

const LIGHT = {
  cardClass: "border border-subtle bg-light text-dark shadow-dark/20",
  labelClass: "text-[#3F7A00]",
  descriptionClass: "text-dark/75",
};

const STEPS: Step[] = [
  {
    title: "Upload your records",
    description:
      "Add CSV, JSON or text files of the events that shaped your year. yearlyy shows which months they cover and whether that is enough.",
    illustration: <ActivityIllustration />,
    ...LIGHT,
  },
  {
    title: "Discover meaningful patterns",
    description:
      "Once you agree, yearlyy uses AI to identify achievements, recurring themes, challenges and blind spots.",
    illustration: <CausesIllustration />,
    cardClass: "bg-primary text-dark shadow-primary/40",
    labelClass: "text-dark",
    descriptionClass: "text-dark/80",
  },
  {
    title: "Review the evidence",
    description: "Every insight links to the entries behind it, with a confidence level. If the evidence is thin, yearlyy says so.",
    illustration: <EvidenceIllustration />,
    ...LIGHT,
  },
  {
    title: "Plan what comes next",
    description: "Convert your findings into a practical 7-day, 30-day and 90-day action plan.",
    illustration: <NextStepIllustration />,
    cardClass: "bg-dark text-light shadow-dark/40",
    labelClass: "text-primary",
    descriptionClass: "text-light/75",
  },
];

export function StepCards() {
  return (
    <ol className="grid gap-8 md:grid-cols-2">
      {STEPS.map((step, index) => (
        <li
          key={step.title}
          className={cn(
            "rounded-[2.25rem] p-8 shadow-[0_24px_48px_-20px_var(--tw-shadow-color)] sm:p-11",
            step.cardClass,
          )}
        >
          <p
            className={cn(
              "flex items-center gap-3 text-sm font-bold uppercase tracking-[0.18em]",
              step.labelClass,
            )}
          >
            <span aria-hidden className="h-0.5 w-6 bg-current" />
            Step {index + 1}
          </p>
          <div className="mt-10">{step.illustration}</div>
          <h3 className="mt-10 text-3xl font-bold tracking-tight">{step.title}</h3>
          <p className={cn("mt-4 text-lg", step.descriptionClass)}>{step.description}</p>
        </li>
      ))}
    </ol>
  );
}
