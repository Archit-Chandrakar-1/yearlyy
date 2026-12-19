// Responsibility: progress bar. Leave out `value` for work whose remaining time is unknown.
import styles from "./progress.module.css";

interface ProgressProps {
  label: string;
  /** Percentage from 0 to 100. */
  value?: number;
}

export function Progress({ label, value }: ProgressProps) {
  const isKnown = value !== undefined;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={isKnown ? 0 : undefined}
      aria-valuemax={isKnown ? 100 : undefined}
      className="h-3 overflow-hidden rounded-full bg-dark/10"
    >
      {isKnown ? (
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-base ease-smooth"
          style={{ width: `${value}%` }}
        />
      ) : (
        <div className={`h-full w-1/3 rounded-full bg-primary ${styles.bar}`} />
      )}
    </div>
  );
}
