// Responsibility: maps raw rows from any parser onto the common NormalizedRecord shape.
import "server-only";
import { isMonthFirst, parseDate } from "@/lib/parsers/parse-date";
import type { NormalizedRecordDraft } from "@/lib/types";

export interface RawRow {
  /** 1-based position in the uploaded file, not counting a header row. */
  sourceRow: number;
  values: Record<string, string>;
  /** The row has more or fewer fields than the header. */
  isMisaligned?: boolean;
}

const MAX_TITLE = 200;
const MAX_DESCRIPTION = 2000;
const MAX_AMOUNT = 1e12; // The column is numeric(14, 2).

// Column names recognised for each field, best match first.
const FIELD_NAMES = {
  date: ["date", "day", "start date", "start datetime", "start", "occurred on", "transaction date", "completed", "timestamp", "created", "created at"],
  title: ["title", "summary", "name", "subject", "event", "merchant", "payee", "project", "task", "entry", "text"],
  description: ["description", "notes", "note", "details", "body", "content", "memo", "comment"],
  category: ["category", "type", "tag", "tags", "label", "mood", "status"],
  amount: ["amount", "cost", "price", "total", "debit", "value"],
  currency: ["currency"],
};

const CURRENCY_SYMBOLS: Record<string, string> = { "₹": "INR", $: "USD", "€": "EUR", "£": "GBP" };

const SENSITIVE_COLUMN =
  /\b(e ?mails?|phones?|mobile|attendees?|guests?|invitees?|organi[sz]er|creator|contacts?|address|location|password|account|card|iban|ifsc|upi|pan|aadhaar|ssn|passport)\b/;

const simplify = (name: string) =>
  name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export const isSensitiveColumn = (name: string) => SENSITIVE_COLUMN.test(simplify(name));

export function getColumns(rows: RawRow[]): string[] {
  return [...new Set(rows.flatMap((row) => Object.keys(row.values)))];
}

export function removeColumns(rows: RawRow[], excluded: string[]): RawRow[] {
  return rows.map(({ sourceRow, values }) => ({
    sourceRow,
    values: Object.fromEntries(Object.entries(values).filter(([name]) => !excluded.includes(name))),
  }));
}

function parseAmount(text: string): number | null {
  const isNegative = /^\(.*\)$/.test(text) || text.includes("-");
  const digits = text.replace(/[^\d.]/g, "");
  const amount = Number(digits);
  if (!digits || !Number.isFinite(amount) || amount >= MAX_AMOUNT) return null;
  return isNegative ? -amount : amount;
}

function findCurrency(currency: string, amount: string): string | null {
  if (/^[a-z]{3}$/i.test(currency)) return currency.toUpperCase();
  const symbol = Object.keys(CURRENCY_SYMBOLS).find((candidate) => amount.includes(candidate));
  return symbol ? CURRENCY_SYMBOLS[symbol] : null;
}

/** Rows with no usable text are dropped. */
export function normalizeRecords(rows: RawRow[]): NormalizedRecordDraft[] {
  const columns = getColumns(rows);
  const find = (names: string[]) =>
    names.map((name) => columns.find((column) => simplify(column) === name)).find(Boolean);

  const dateColumn = find(FIELD_NAMES.date) ?? columns.find((column) => /\bdate\b/.test(simplify(column)));
  const titleColumn = find(FIELD_NAMES.title);
  const descriptionColumn = find(FIELD_NAMES.description);
  const categoryColumn = find(FIELD_NAMES.category);
  const amountColumn = find(FIELD_NAMES.amount);
  const currencyColumn = find(FIELD_NAMES.currency);

  const mapped = [dateColumn, titleColumn, descriptionColumn, categoryColumn, amountColumn, currencyColumn];
  const otherColumns = columns.filter((column) => !mapped.includes(column));
  const monthFirst = isMonthFirst(rows.map((row) => (dateColumn && row.values[dateColumn]) || ""));

  return rows.flatMap(({ sourceRow, values }) => {
    const read = (column: string | undefined) => (column && values[column]) || "";
    const longTitle = read(titleColumn);

    // Unrecognised columns stay visible to the analysis, because the user chose to keep them.
    const details = [
      longTitle.length > MAX_TITLE ? longTitle : "",
      read(descriptionColumn),
      ...otherColumns.filter((column) => values[column]).map((column) => `${column}: ${values[column]}`),
    ]
      .filter(Boolean)
      .join("\n");
    const title = (longTitle || details.split("\n")[0] || read(categoryColumn)).slice(0, MAX_TITLE);
    if (!title) return [];

    const amount = read(amountColumn);
    return [
      {
        sourceRow,
        occurredOn: parseDate(read(dateColumn), monthFirst),
        title,
        description: details && details !== title ? details.slice(0, MAX_DESCRIPTION) : null,
        category: read(categoryColumn).slice(0, 100) || null,
        amount: parseAmount(amount),
        currency: findCurrency(read(currencyColumn), amount),
        metadata: {},
      },
    ];
  });
}
