// Responsibility: progress bar for work whose remaining time is unknown.
import styles from "./progress.module.css";

export function Progress({ label }: { label: string }) {
  return (
    <div role="progressbar" aria-label={label} className="h-3 overflow-hidden rounded-full bg-dark/10">
      <div className={`h-full w-1/3 rounded-full bg-primary ${styles.bar}`} />
    </div>
  );
}
