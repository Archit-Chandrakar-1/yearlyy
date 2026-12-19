// Responsibility: domain types shared by the client, route handlers and lib modules.
// Types only: nothing here may contain secrets.
import type {
  CAREER_CATEGORIES,
  CHAT_SCOPES,
  DATA_SOURCE_KINDS,
  EVIDENCE_STATUSES,
  FILE_FORMATS,
  INSIGHT_TYPES,
  LEVELS,
  PLAN_HORIZONS,
  PROJECT_FOCUSES,
  PROJECT_STATUSES,
} from "@/lib/constants";

export type ProjectFocus = (typeof PROJECT_FOCUSES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type DataSourceKind = (typeof DATA_SOURCE_KINDS)[number];
export type FileFormat = (typeof FILE_FORMATS)[number];
export type InsightType = (typeof INSIGHT_TYPES)[number];
export type CareerCategory = (typeof CAREER_CATEGORIES)[number];
export type EvidenceStatus = (typeof EVIDENCE_STATUSES)[number];
export type PlanHorizon = (typeof PLAN_HORIZONS)[number];
export type ChatScope = (typeof CHAT_SCOPES)[number];
export type Level = (typeof LEVELS)[number];

export interface Project {
  id: string;
  title: string;
  year: number;
  focus: ProjectFocus;
  goals: string | null;
  status: ProjectStatus;
  /** Public review ID. Only resolves publicly once the review is published. */
  shareId: string;
  createdAt: string;
  updatedAt: string;
}

/** What the list of a user's reviews shows. */
export type ProjectSummary = Pick<Project, "id" | "title" | "year">;

export interface DataSource {
  id: string;
  projectId: string;
  kind: DataSourceKind;
  format: FileFormat;
  fileName: string;
  recordCount: number;
  createdAt: string;
}

export interface NormalizedRecord {
  id: string;
  projectId: string;
  dataSourceId: string;
  /** 1-based position in the uploaded file, so evidence can be traced back to it. */
  sourceRow: number;
  /** ISO date (YYYY-MM-DD), or null when the source has no usable date. */
  occurredOn: string | null;
  title: string;
  description: string | null;
  category: string | null;
  amount: number | null;
  currency: string | null;
  metadata: Record<string, unknown>;
}

/** A record before it has been stored and given database IDs. */
export type NormalizedRecordDraft = Omit<NormalizedRecord, "id" | "projectId" | "dataSourceId">;

export interface EvidenceReference {
  recordId: string;
  /** Text from the record. For insights the server copies it; the model never supplies it. */
  quote: string;
  /** Why this record supports the claim. */
  reason: string;
}

/** Evidence with the details a reader needs to recognise the original entry. */
export interface SourcedEvidence extends EvidenceReference {
  record: {
    title: string;
    occurredOn: string | null;
    sourceRow: number;
    fileName: string;
    /** The record's own ID in a career dataset, such as C001. */
    sourceId?: string;
    /** How certain that career record is. */
    status?: EvidenceStatus;
  };
}

export interface Insight {
  id: string;
  projectId: string;
  type: InsightType;
  title: string;
  /** What the records show. */
  summary: string;
  /** What the AI makes of it. Always shown separately from the summary. */
  interpretation: string | null;
  /** Model confidence from 0 to 1. */
  confidence: number;
  evidence: EvidenceReference[];
  createdAt: string;
}

/** An insight as returned by the API for display. */
export interface SourcedInsight extends Omit<Insight, "evidence"> {
  evidence: SourcedEvidence[];
}

export interface AnalysisState {
  status: ProjectStatus;
  insights: SourcedInsight[];
}

/** Reply to POST /api/analysis. */
export type AnalysisResult =
  | { status: "complete"; insightCount: number }
  | { status: "insufficient"; message: string };

export interface PreviewColumn {
  name: string;
  /** The name suggests personal identifiers, so the column starts excluded. */
  isSensitive: boolean;
}

/** How much of the review year the uploaded data covers, without career datasets. */
export interface Coverage {
  /** Entries in each month, by YYYY-MM. Months with none are left out. */
  entriesByMonth: Record<string, number>;
  /** Entries with no date. They count as entries, but not towards any month. */
  undated: number;
}

/** Reply to POST /api/uploads/preview. Nothing in it has been stored. */
export interface UploadPreview {
  columns: PreviewColumn[];
  sampleRows: Record<string, string>[];
  recordCount: number;
  skippedCount: number;
  dateRange: { from: string; to: string } | null;
  /** The file has the columns of a career dataset, which has its own page. */
  isCareerDataset: boolean;
}

export interface PlanAction<Evidence = SourcedEvidence> {
  id: string;
  action: string;
  /** When to do it, counted from when the plan was made. Missing in plans made before this existed. */
  horizon?: PlanHorizon;
  /** How often, or by when. */
  schedule: string;
  effort: Level;
  expectedImpact: string;
  evidence: Evidence[];
  isAccepted: boolean;
  /** The wording is now the user's own, so the evidence may no longer match it. */
  isEdited: boolean;
}

export interface PlanGoal<Evidence = SourcedEvidence> {
  id: string;
  title: string;
  desiredOutcome: string;
  timeframe: string;
  successMetric: string;
  /** AI interpretation: why the evidence suggests this goal. */
  rationale: string;
  evidence: Evidence[];
  actions: PlanAction<Evidence>[];
}

export interface PlanFocusArea<Evidence = SourcedEvidence> {
  id: string;
  title: string;
  /** AI interpretation: why this area matters. */
  reason: string;
  priority: Level;
  evidence: Evidence[];
  goals: PlanGoal<Evidence>[];
}

/** Always private to the project. Nothing in the app acts on a plan or shares it. */
export interface ActionPlan<Evidence = SourcedEvidence> {
  title: string;
  year: number;
  direction: string;
  focusAreas: PlanFocusArea<Evidence>[];
  limitations: string | null;
  confidence: number;
  /** Accepted once every remaining action has been accepted. */
  status: "draft" | "accepted";
  createdAt: string;
  updatedAt: string;
}

/** Reply to GET and PATCH /api/action-plan. */
export interface ActionPlanState {
  plan: ActionPlan | null;
  isGenerating: boolean;
}

/** What a conclusion rests on, worked out from its sources and not from the AI's own claim. */
export type CareerBasis = "confirmed" | "interpretation" | "insufficient";

export interface CareerSource {
  /** The record_id from the uploaded file. */
  sourceId: string;
  observation: string;
  evidence: string;
  status: EvidenceStatus;
}

export interface CareerConclusion {
  title: string;
  /** Null when none of the cited records is confirmed. */
  confirmedEvidence: string | null;
  interpretation: string | null;
  missingEvidence: string | null;
  basis: CareerBasis;
  confidence: Level;
  sourceIds: string[];
}

export interface CareerPriority {
  title: string;
  reason: string;
  firstStep: string;
  successMeasure: string;
  confidence: Level;
  sourceIds: string[];
}

export interface CareerWeek {
  week: number;
  focus: string;
  actions: Array<{ action: string; doneWhen: string; sourceIds: string[] }>;
}

export interface CareerReview {
  headline: string | null;
  strengths: CareerConclusion[];
  slowed: CareerConclusion[];
  rootCauses: CareerConclusion[];
  gaps: Array<{ topic: string; whyItMatters: string; sourceIds: string[] }>;
  priorities: CareerPriority[];
  plan: CareerWeek[];
  limitations: string | null;
  /** Every record cited above, in its redacted form. */
  sources: CareerSource[];
  createdAt: string;
}

export interface CareerRowIssue {
  /** 1-based, not counting the header. */
  row: number;
  message: string;
}

/** Reply to POST /api/career/dataset/preview. Nothing in it has been stored. */
export interface CareerPreview {
  validCount: number;
  issues: CareerRowIssue[];
  ignoredColumns: string[];
  statusCounts: Record<EvidenceStatus, number>;
  sample: Array<{ sourceId: string; category: CareerCategory; observation: string; status: EvidenceStatus }>;
}

/** Reply to GET /api/career. */
export interface CareerState {
  dataset: { fileName: string; recordCount: number } | null;
  isRunning: boolean;
  hasFailed: boolean;
  hasConsent: boolean;
  review: CareerReview | null;
}

/** Reply to POST /api/career. */
export type CareerResult = { status: "complete"; review: CareerReview } | { status: "insufficient"; message: string };

export interface CareerAction {
  id: string;
  title: string;
  whyItMatters: string;
  /** Title of the confirmed insight this action comes from. */
  relatedInsight: string;
  expectedOutcome: string;
  completionCriteria: string;
  priority: PlanHorizon;
  /** YYYY-MM-DD */
  targetDate: string;
  isComplete: boolean;
  /** Changed by hand, so regenerating must never replace it. */
  isEdited: boolean;
  /** Confirmed records behind the action, in their redacted form. */
  sources: CareerSource[];
}

export interface CareerPlan {
  /** The day the plan was first made. YYYY-MM-DD */
  startDate: string;
  updatedAt: string;
  actions: CareerAction[];
}

/** Reply to GET /api/career/plan. */
export interface CareerPlanState {
  plan: CareerPlan | null;
  isGenerating: boolean;
  hasReview: boolean;
  hasConsent: boolean;
}

/** Reply to POST /api/career/plan. */
export type CareerPlanResult = { status: "complete"; plan: CareerPlan } | { status: "insufficient"; message: string };

/** The checked parts of an answer, other than its text. */
export interface ChatAnswer {
  /** Null when part of the answer was rejected, since the summary may have relied on it. */
  shortSummary: string | null;
  interpretation: string | null;
  limitations: string | null;
  confidence: number;
  isInsufficient: boolean;
  followUpQuestions: string[];
  /** Titles and quotes are the redacted versions the AI was given. */
  evidence: SourcedEvidence[];
}

export interface ChatMessage {
  id: string;
  content: string;
  createdAt: string;
  /** Null for the user's own questions. */
  answer: ChatAnswer | null;
}

export interface ChatConversation {
  /** Null for messages saved before conversations existed. They can be read, not continued. */
  id: string | null;
  messages: ChatMessage[];
}

export interface ChatHistory {
  /** Newest first. */
  conversations: ChatConversation[];
  hasConsent: boolean;
}

export interface ReviewSlide {
  heading: string;
  body: string;
}

/** Public review. Deliberately excludes projectId, raw records and evidence quotes. */
export interface SharedReview {
  shareId: string;
  title: string;
  year: number;
  slides: ReviewSlide[];
}

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "AGE_NOT_CONFIRMED"
  | "NOT_FOUND"
  | "CONFLICT"
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_FILE_TYPE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "NOT_IMPLEMENTED"
  | "AI_ERROR"
  | "DATABASE_ERROR"
  | "AI_TIMEOUT"
  | "SERVICE_UNAVAILABLE";

/** Body of every failed API response. */
export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    details?: unknown;
  };
}

/** State of a client request, used by every hook so pages handle loading the same way. */
export type AsyncState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; error: ApiErrorBody["error"] };
