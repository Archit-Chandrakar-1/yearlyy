// Responsibility: domain types shared by the client, route handlers and lib modules.
// Types only: nothing here may contain secrets or the owner token hash.
import type {
  DATA_SOURCE_KINDS,
  FILE_FORMATS,
  INSIGHT_TYPES,
  LEVELS,
  PROJECT_FOCUSES,
  PROJECT_STATUSES,
} from "@/lib/constants";

export type ProjectFocus = (typeof PROJECT_FOCUSES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type DataSourceKind = (typeof DATA_SOURCE_KINDS)[number];
export type FileFormat = (typeof FILE_FORMATS)[number];
export type InsightType = (typeof INSIGHT_TYPES)[number];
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
  record: { title: string; occurredOn: string | null; sourceRow: number; fileName: string };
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

/** Reply to POST /api/uploads/preview. Nothing in it has been stored. */
export interface UploadPreview {
  columns: PreviewColumn[];
  sampleRows: Record<string, string>[];
  recordCount: number;
  skippedCount: number;
  dateRange: { from: string; to: string } | null;
}

export interface PlanAction<Evidence = SourcedEvidence> {
  id: string;
  action: string;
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

export interface ChatHistory {
  messages: ChatMessage[];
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
  | "NOT_FOUND"
  | "CONFLICT"
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_FILE_TYPE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "NOT_IMPLEMENTED"
  | "AI_ERROR"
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
