// Responsibility: domain types shared by the client, route handlers and lib modules.
// Types only: nothing here may contain secrets or the owner token hash.
import type {
  ACTION_PRIORITIES,
  DATA_SOURCE_KINDS,
  FILE_FORMATS,
  INSIGHT_TYPES,
  PROJECT_FOCUSES,
  PROJECT_STATUSES,
  QUARTERS,
} from "@/lib/constants";

export type ProjectFocus = (typeof PROJECT_FOCUSES)[number];
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export type DataSourceKind = (typeof DATA_SOURCE_KINDS)[number];
export type FileFormat = (typeof FILE_FORMATS)[number];
export type InsightType = (typeof INSIGHT_TYPES)[number];
export type ActionPriority = (typeof ACTION_PRIORITIES)[number];
export type Quarter = (typeof QUARTERS)[number];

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
  /** Text copied from the record, checked by lib/ai/evidence-validator.ts. */
  quote: string;
  /** Why this record supports the claim. */
  reason: string;
}

export interface Insight {
  id: string;
  projectId: string;
  type: InsightType;
  title: string;
  summary: string;
  /** Model confidence from 0 to 1. */
  confidence: number;
  evidence: EvidenceReference[];
  createdAt: string;
}

export interface ActionItem {
  title: string;
  rationale: string;
  priority: ActionPriority;
  quarter: Quarter;
  successMetric: string;
  /** Insights this action is based on. */
  insightIds: string[];
}

export interface ActionPlan {
  id: string;
  projectId: string;
  targetYear: number;
  summary: string;
  items: ActionItem[];
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  projectId: string;
  role: "user" | "assistant";
  content: string;
  evidence: EvidenceReference[];
  createdAt: string;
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
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_FILE_TYPE"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "NOT_IMPLEMENTED"
  | "AI_ERROR";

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
