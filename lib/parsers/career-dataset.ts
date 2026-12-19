// Responsibility: checks a career CSV against its required columns and allowed values, and turns
// the valid rows into records. Bad rows are reported by number and left out.
import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/api-response";
import { CAREER_CATEGORIES, EVIDENCE_STATUSES, LEVELS, MAX_CAREER_ROWS } from "@/lib/constants";
import { getColumns } from "@/lib/parsers/normalize-records";
import { parseDate } from "@/lib/parsers/parse-date";
import { parseFile } from "@/lib/parsers/parse-file";
import type { CareerRowIssue, NormalizedRecordDraft } from "@/lib/types";

const REQUIRED_COLUMNS = [
  "record_id",
  "date",
  "category",
  "signal_type",
  "observation",
  "chat_evidence",
  "career_impact",
  "evidence_status",
  "confidence",
];
const OPTIONAL_COLUMNS = ["impact_level", "root_cause_theme", "recommended_action", "success_measure"];

/** True if a file has every column of a career dataset. */
export const isCareerDataset = (columns: string[]) => REQUIRED_COLUMNS.every((name) => columns.includes(name));

const text = (name: string, max = 1000) =>
  z.string().min(1, `${name} is empty`).max(max, `${name} is longer than ${max} characters`);
const oneOf = <const Values extends readonly [string, ...string[]]>(name: string, values: Values) =>
  z.preprocess(
    (value) => String(value).toLowerCase(),
    z.enum(values, { message: `${name} must be one of: ${values.join(", ")}` }),
  );
const optionalText = z.string().max(1000, "A field is longer than 1000 characters").default("");

const rowSchema = z.object({
  record_id: z.string().regex(/^[A-Za-z0-9_-]{1,20}$/, "record_id is missing or not a simple ID such as C001"),
  date: z.string().transform((value, context) => {
    const date = parseDate(value);
    if (!date) context.addIssue({ code: "custom", message: "date is not a valid date" });
    return date ?? "";
  }),
  category: oneOf("category", CAREER_CATEGORIES),
  signal_type: text("signal_type", 100),
  observation: text("observation", 500),
  chat_evidence: text("chat_evidence"),
  career_impact: text("career_impact"),
  evidence_status: oneOf("evidence_status", EVIDENCE_STATUSES),
  confidence: oneOf("confidence", LEVELS),
  impact_level: optionalText,
  root_cause_theme: optionalText,
  recommended_action: optionalText,
  success_measure: optionalText,
});

/** The parts of a career row that have no column of their own in normalized_records. */
export const careerMetadataSchema = z.object({
  sourceId: z.string(),
  signalType: z.string(),
  careerImpact: z.string(),
  evidenceStatus: z.enum(EVIDENCE_STATUSES),
  confidence: z.enum(LEVELS),
  impactLevel: z.string(),
  rootCause: z.string(),
  recommendedAction: z.string(),
  successMeasure: z.string(),
});
export type CareerMetadata = z.infer<typeof careerMetadataSchema>;
export type CareerRecordDraft = NormalizedRecordDraft & { metadata: CareerMetadata };

export interface CareerDataset {
  records: CareerRecordDraft[];
  issues: CareerRowIssue[];
  ignoredColumns: string[];
}

export async function parseCareerDataset(file: File, year: number): Promise<CareerDataset> {
  if (!/\.csv$/i.test(file.name)) {
    throw new ApiError("UNSUPPORTED_FILE_TYPE", "The career dataset must be a CSV file");
  }
  const { rows } = await parseFile(file);
  const columns = getColumns(rows);
  const missing = REQUIRED_COLUMNS.filter((name) => !columns.includes(name));
  if (missing.length) {
    throw new ApiError("VALIDATION_ERROR", `This file is missing required columns: ${missing.join(", ")}`);
  }
  if (rows.length > MAX_CAREER_ROWS) {
    throw new ApiError("VALIDATION_ERROR", `A career dataset can have up to ${MAX_CAREER_ROWS} rows`);
  }

  const issues: CareerRowIssue[] = [];
  const seen = new Set<string>();
  const records = rows.flatMap(({ sourceRow, values, isMisaligned }): CareerRecordDraft[] => {
    const reject = (message: string) => {
      issues.push({ row: sourceRow, message });
      return [];
    };
    if (isMisaligned) return reject("The number of fields doesn’t match the header. Check for a missing quotation mark or comma.");
    const result = rowSchema.safeParse(values);
    if (!result.success) return reject(result.error.issues[0].message);
    const row = result.data;
    if (seen.has(row.record_id)) return reject(`record_id ${row.record_id} is used more than once`);
    if (!row.date.startsWith(`${year}-`)) return reject(`The date is outside ${year}`);
    seen.add(row.record_id);

    return [
      {
        sourceRow,
        occurredOn: row.date,
        title: row.observation,
        description: row.chat_evidence,
        category: row.category,
        amount: null,
        currency: null,
        metadata: {
          sourceId: row.record_id,
          signalType: row.signal_type,
          careerImpact: row.career_impact,
          evidenceStatus: row.evidence_status,
          confidence: row.confidence,
          impactLevel: row.impact_level,
          rootCause: row.root_cause_theme,
          recommendedAction: row.recommended_action,
          successMeasure: row.success_measure,
        },
      },
    ];
  });
  const known = [...REQUIRED_COLUMNS, ...OPTIONAL_COLUMNS];
  return { records, issues, ignoredColumns: columns.filter((name) => !known.includes(name)) };
}
