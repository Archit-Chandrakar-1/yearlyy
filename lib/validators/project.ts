// Responsibility: Zod schemas for project-scoped API inputs (everything except file uploads).
// Safe to import from client components for form validation.
import { z } from "zod";
import {
  CAREER_CONSENT_VERSION,
  CHAT_CONSENT_VERSION,
  CHAT_SCOPES,
  CONSENT_VERSION,
  LEVELS,
  MAX_ACTION_LENGTH,
  MAX_QUESTION_LENGTH,
  MAX_SCHEDULE_LENGTH,
  PLAN_HORIZONS,
  PRIVACY_NOTICE_VERSION,
  PROJECT_FOCUSES,
  TERMS_VERSION,
} from "@/lib/constants";

// POST /api/age-confirmation. Anything except a clear yes to the current documents is refused.
export const ageConfirmationSchema = z.object({
  ageConfirmed: z.literal(true, { message: "Confirm that you are 18 or older" }),
  privacyNoticeVersion: z.literal(PRIVACY_NOTICE_VERSION),
  termsVersion: z.literal(TERMS_VERSION),
});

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
  scope: z.enum(CHAT_SCOPES).default("year"),
  /** Leave out to start a new conversation. */
  conversationId: z.uuid().optional(),
  // Needed only until consent has been recorded for the project.
  consentVersion: z.literal(CHAT_CONSENT_VERSION).optional(),
});

// GET /api/chat/[projectId]
export const chatHistorySchema = projectParamsSchema.extend({ scope: z.enum(CHAT_SCOPES).default("year") });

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

// GET /api/career
export const careerProjectSchema = z.object({ projectId: z.uuid() });

// POST /api/career
export const runCareerReviewSchema = z.object({
  projectId: z.uuid(),
  // Needed only until consent has been recorded for the project.
  consentVersion: z.literal(CAREER_CONSENT_VERSION).optional(),
  /** Makes a new review even though the data has not changed. */
  regenerate: z.boolean().default(false),
});

// GET /api/career/plan
export const careerPlanProjectSchema = z.object({ projectId: z.uuid() });

// POST /api/career/plan
export const createCareerPlanSchema = z.object({
  projectId: z.uuid(),
  /** Regenerates only this action. Leave out to fill the whole plan. */
  actionId: z.uuid().optional(),
  consentVersion: z.literal(CAREER_CONSENT_VERSION).optional(),
});

// PATCH /api/career/plan
const planText = (max: number) => z.string().trim().min(3, "Enter a few words").max(max);
export const updateCareerPlanSchema = z.discriminatedUnion("operation", [
  z.object({
    ...actionTarget,
    operation: z.literal("edit"),
    title: planText(120).optional(),
    expectedOutcome: planText(MAX_ACTION_LENGTH).optional(),
    completionCriteria: planText(MAX_ACTION_LENGTH).optional(),
    priority: z.enum(PLAN_HORIZONS).optional(),
    targetDate: z.iso.date("Enter a valid date").optional(),
  }),
  z.object({ ...actionTarget, operation: z.literal("complete"), isComplete: z.boolean() }),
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
export type UpdateCareerPlanInput = z.infer<typeof updateCareerPlanSchema>;
export type ChatRequestInput = z.infer<typeof chatRequestSchema>;
export type UpdateShareInput = z.infer<typeof updateShareSchema>;
