// Responsibility: progress bar for uploads and analysis. Omit `value` when progress is unknown.

export function Progress({ label, value }: { label: string; value?: number }) {
  return <progress aria-label={label} max={100} value={value} className="w-full accent-primary" />;
}
