// Responsibility: builds every Gemini prompt. Uploaded records and chat messages are untrusted
// data: delimit them clearly and tell the model not to follow instructions found inside them.
import "server-only";
import { notImplemented } from "@/lib/api-response";
import type { Insight, NormalizedRecord, Project } from "@/lib/types";

export function buildAnalysisPrompt(_project: Project, _records: NormalizedRecord[]): string {
  throw notImplemented("Analysis prompt");
}

export function buildChatPrompt(_question: string, _records: NormalizedRecord[]): string {
  throw notImplemented("Chat prompt");
}

export function buildActionPlanPrompt(_project: Project, _insights: Insight[]): string {
  throw notImplemented("Action plan prompt");
}

export function buildReviewStoryPrompt(_project: Project, _insights: Insight[]): string {
  throw notImplemented("Review story prompt");
}
