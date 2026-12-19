// Responsibility: Zod schemas for Gemini structured outputs. Convert one with z.toJSONSchema()
// for the request, then parse the reply with the same schema before trusting it.
import "server-only";
import { z } from "zod";
import { LEVELS, PLAN_HORIZONS } from "@/lib/constants";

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

const text = z.string().trim().min(1);

const planActionSchema = z.object({
  action: text.describe("One concrete step the person can take themselves"),
  horizon: z.enum(PLAN_HORIZONS),
  frequency_or_deadline: text,
  effort: z.enum(LEVELS),
  expected_impact: text.describe("Worded as a possibility"),
  evidence_ids: evidenceIdsSchema,
});

const planGoalSchema = z.object({
  title: text,
  desired_outcome: text,
  timeframe: text,
  success_metric: text.describe("Something the person can count or check"),
  rationale: text.describe("Why the evidence suggests this goal, worded as a possibility"),
  evidence_ids: evidenceIdsSchema,
  action_items: z.array(planActionSchema).describe("One to three"),
});

export const actionPlanOutputSchema = z.object({
  plan_title: text,
  year: z.number().int(),
  overall_direction: z.string().trim(),
  focus_areas: z
    .array(
      z.object({
        title: text,
        reason: text.describe("Why this matters, worded as a possibility"),
        priority: z.enum(LEVELS),
        related_evidence_ids: evidenceIdsSchema,
        goals: z.array(planGoalSchema).describe("One to three"),
      }),
    )
    .describe("At most three"),
  confidence: z.number().min(0).max(1),
  limitations: z.string().trim(),
  insufficient_evidence: z.boolean(),
});

const careerConclusionSchema = z.object({
  title: text,
  confirmed_evidence: z.string().trim().describe("Facts from confirmed records only, or empty"),
  interpretation: z.string().trim().describe("Worded as a possibility, or empty"),
  missing_evidence: z.string().trim().describe("What is not shown yet, or empty"),
  confidence: z.enum(LEVELS),
  evidence_ids: evidenceIdsSchema,
});

export const careerOutputSchema = z.object({
  headline: z.object({ text: z.string().trim(), evidence_ids: evidenceIdsSchema }),
  strengths: z.array(careerConclusionSchema),
  slowed: z.array(careerConclusionSchema),
  root_causes: z.array(careerConclusionSchema),
  gaps: z.array(z.object({ topic: text, why_it_matters: text, evidence_ids: evidenceIdsSchema })),
  priorities: z.array(
    z.object({
      title: text,
      reason: text,
      first_step: text,
      success_measure: text,
      confidence: z.enum(LEVELS),
      evidence_ids: evidenceIdsSchema,
    }),
  ),
  plan: z.array(
    z.object({
      focus: text,
      actions: z.array(z.object({ action: text, done_when: text, evidence_ids: evidenceIdsSchema })),
    }),
  ).describe("Four weeks, in order"),
  limitations: z.string().trim(),
  insufficient_evidence: z.boolean(),
});

export const careerPlanOutputSchema = z.object({
  actions: z.array(
    z.object({
      priority: z.enum(PLAN_HORIZONS),
      title: text.describe("Short, in sentence case, starting with a verb"),
      why_it_matters: text.describe("Only what the cited records support"),
      related_insight: text.describe('"ref" of one insight'),
      evidence_ids: evidenceIdsSchema,
      expected_outcome: text.describe("Worded as a possibility"),
      completion_criteria: text.describe("Something the person can check"),
      days_from_start: z.number().int(),
    }),
  ),
  insufficient_evidence: z.boolean(),
});

export const reviewStoryOutputSchema = z.object({
  title: z.string().min(1),
  slides: z.array(z.object({ heading: z.string().min(1), body: z.string().min(1) })).min(1),
});

export type AnalysisOutput = z.infer<typeof analysisOutputSchema>;
export type ChatOutput = z.infer<typeof chatOutputSchema>;
export type ReviewStoryOutput = z.infer<typeof reviewStoryOutputSchema>;
