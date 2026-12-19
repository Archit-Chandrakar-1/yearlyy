// Responsibility: Zod schemas for Gemini structured outputs. Convert one with z.toJSONSchema()
// for the request, then parse the reply with the same schema before trusting it.
import "server-only";
import { z } from "zod";
import { ACTION_PRIORITIES, QUARTERS } from "@/lib/constants";

export const evidenceReferenceSchema = z.object({
  recordId: z.string().describe("ID of a record supplied in the prompt"),
  quote: z.string().min(1).describe("Text copied exactly from that record"),
  reason: z.string().min(1).describe("Why the record supports the claim"),
});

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
  answerable: z.boolean().describe("False when the records do not contain the answer"),
  answer: z.string().min(1),
  evidence: z.array(evidenceReferenceSchema),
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
