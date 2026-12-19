// Responsibility: Zod schemas for Gemini structured outputs. Convert one with z.toJSONSchema()
// for the request, then parse the reply with the same schema before trusting it.
import "server-only";
import { z } from "zod";
import { ACTION_PRIORITIES, QUARTERS } from "@/lib/constants";

const evidenceIdsSchema = z.array(z.string()).describe('"ref" values of the records used');

const analysisItemSchema = z.object({
  title: z.string().trim().min(1).describe("Short headline"),
  observed_fact: z.string().trim().min(1).describe("Only what the cited records state"),
  interpretation: z.string().trim().min(1).describe("What it may mean, worded as a possibility"),
  confidence: z.number().min(0).max(1),
  evidence_ids: evidenceIdsSchema,
});

// Sections may be empty: forcing a minimum would push the model to invent content.
export const analysisOutputSchema = z.object({
  year_summary: z.object({ text: z.string().trim(), evidence_ids: evidenceIdsSchema }),
  achievements: z.array(analysisItemSchema),
  patterns: z.array(analysisItemSchema),
  difficult_periods: z.array(analysisItemSchema),
  turning_points: z.array(analysisItemSchema),
  blind_spots: z.array(analysisItemSchema),
  recommendations: z.array(analysisItemSchema),
  confidence: z.number().min(0).max(1).describe("Confidence in the analysis as a whole"),
  insufficient_evidence: z.boolean().describe("True when the records cannot support an analysis"),
});

export const chatOutputSchema = z.object({
  short_summary: z.string().trim().describe("The direct answer in one sentence of fact"),
  // One entry per claim, so a claim without valid evidence can be removed by itself.
  answer: z
    .array(z.object({ statement: z.string().trim().min(1), evidence_ids: evidenceIdsSchema }))
    .describe("Facts that answer the question, one per entry"),
  interpretation: z.string().trim().describe("What the facts may mean, or empty"),
  evidence_ids: evidenceIdsSchema,
  confidence: z.number().min(0).max(1),
  limitations: z.string().trim().describe("What the records cannot show, or empty"),
  insufficient_evidence: z.boolean(),
  suggested_follow_up_questions: z.array(z.string().trim()),
});

export const actionPlanOutputSchema = z.object({
  summary: z.string().min(1),
  items: z
    .array(
      z.object({
        title: z.string().min(1),
        rationale: z.string().min(1),
        priority: z.enum(ACTION_PRIORITIES),
        quarter: z.enum(QUARTERS),
        successMetric: z.string().min(1),
        insightIds: z.array(z.string()).min(1),
      }),
    )
    .min(1),
});

export const reviewStoryOutputSchema = z.object({
  title: z.string().min(1),
  slides: z.array(z.object({ heading: z.string().min(1), body: z.string().min(1) })).min(1),
});

export type AnalysisOutput = z.infer<typeof analysisOutputSchema>;
export type ChatOutput = z.infer<typeof chatOutputSchema>;
export type ActionPlanOutput = z.infer<typeof actionPlanOutputSchema>;
export type ReviewStoryOutput = z.infer<typeof reviewStoryOutputSchema>;
