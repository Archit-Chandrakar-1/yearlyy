// Responsibility: timing logs that never contain personal data. Only the fields below are
// written, so do not add free text, IDs, prompts or error messages here.
import "server-only";

export interface TimingEntry {
  operation: string;
  durationMs: number;
  ok: boolean;
  records?: number;
  contextCharacters?: number;
}

export function logTiming(entry: TimingEntry): void {
  console.info(JSON.stringify({ type: "timing", ...entry }));
}

/** Runs `task` and logs how long it took, whether or not it succeeds. */
export async function measure<Result>(
  operation: string,
  task: () => Promise<Result>,
  describe: (result: Result) => Pick<TimingEntry, "records" | "contextCharacters"> = () => ({}),
): Promise<Result> {
  const start = performance.now();
  const elapsed = () => Math.round((performance.now() - start) * 10) / 10;
  try {
    const result = await task();
    logTiming({ operation, durationMs: elapsed(), ok: true, ...describe(result) });
    return result;
  } catch (error) {
    logTiming({ operation, durationMs: elapsed(), ok: false });
    throw error;
  }
}
