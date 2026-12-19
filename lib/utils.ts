// Responsibility: small pure helpers shared by client and server code.
import type { DataSource } from "@/lib/types";

/** Joins conditional class names. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

/** Whether there is data for the general analysis. Career datasets have their own review. */
export function hasGeneralData(dataSources: DataSource[]): boolean {
  return dataSources.some(({ kind }) => kind !== "career");
}

/** Public base URL of the app, used for metadata and share links. */
export function getAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}
