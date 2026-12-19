// Responsibility: Zod schemas for project-scoped API inputs (everything except file uploads).
// Safe to import from client components for form validation.
import { z } from "zod";
import {
  CHAT_CONSENT_VERSION,
  CONSENT_VERSION,
  LEVELS,
  MAX_ACTION_LENGTH,
  MAX_QUESTION_LENGTH,
  MAX_SCHEDULE_LENGTH,
  PROJECT_FOCUSES,
} from "@/lib/constants";

// POST /api/projects
export const createProjectSchema = z.object({
  title: z.string().trim().min(1).max(120),
  year: z.number().int().min(1970).max(2100),
  focus: z.enum(PROJECT_FOCUSES),
  goals: z.string().trim().max(2000).optional(),
});

// Route params for /api/projects, /api/analysis and /api/chat with [projectId]
export const projectParamsSchema = z.object({ projectId: z.uuid() });

// POST /api/analysis
export const runAnalysisSchema = z.object({
  projectId: z.uuid(),
  // The version proves the user agreed to the current notice, not an older one.
  consentVersion: z.literal(CONSENT_VERSION, { message: "Agree to the current notice first" }),
});

// POST /api/chat
export const chatRequestSchema = z.object({
  projectId: z.uuid(),
  question: z.string().trim().min(3, "Ask a full question").max(MAX_QUESTION_LENGTH),
  // Needed only until consent has been recorded for the project.
  consentVersion: z.literal(CHAT_CONSENT_VERSION).optional(),
});

// POST /api/action-plan
export const createActionPlanSchema = z.object({
  projectId: z.uuid(),
  /** Must be true to overwrite a saved plan, including the user's edits. */
  replaceExisting: z.boolean().default(false),
});

// GET and DELETE /api/action-plan
export const actionPlanProjectSchema = z.object({ projectId: z.uuid() });

// PATCH /api/action-plan
const actionTarget = { projectId: z.uuid(), actionId: z.uuid() };
export const updateActionPlanSchema = z.discriminatedUnion("operation", [
  z.object({
    ...actionTarget,
    operation: z.literal("edit"),
    action: z.string().trim().min(3).max(MAX_ACTION_LENGTH),
    schedule: z.string().trim().min(1).max(MAX_SCHEDULE_LENGTH),
    effort: z.enum(LEVELS),
  }),
  z.object({ ...actionTarget, operation: z.literal("accept"), isAccepted: z.boolean() }),
  z.object({ ...actionTarget, operation: z.literal("remove") }),
]);

// Route params for /api/share/[shareId]
export const shareParamsSchema = z.object({ shareId: z.uuid() });

// PATCH /api/share/[shareId]
export const updateShareSchema = z.object({
  projectId: z.uuid(),
  isPublished: z.boolean(),
});

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateActionPlanInput = z.infer<typeof updateActionPlanSchema>;
export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
export type UpdateShareInput = z.infer<typeof updateShareSchema>;
