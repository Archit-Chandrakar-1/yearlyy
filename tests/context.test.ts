import { describe, expect, it } from "vitest";
import { buildActionPlanContext, buildRecordContext, type ContextResult } from "@/lib/ai/context-builder";
import { RECORD_POLICIES } from "@/lib/ai/context-policy";
import { scopeQuestion } from "@/lib/ai/question-scope";
import { redactIdentifiers } from "@/lib/ai/redact";
import { makeInsight, makeRecord, makeYear } from "./helpers/records";

function ready(result: ContextResult) {
  if (result.status !== "ready") throw new Error(`Expected a context, got: ${result.message}`);
  return result.context;
}
const ids = (result: ContextResult) => [...ready(result).idByRef.values()];

describe("relevance", () => {
  const records = [
    makeRecord({ id: "march-flight", title: "Flight to Goa", sourceKind: "expenses", amount: 5200 }),
    makeRecord({ id: "march-meeting" }),
    makeRecord({ id: "july-flight", occurredOn: "2025-07-02", title: "Flight home", sourceKind: "expenses" }),
  ];
  const ask = (question: string) =>
    buildRecordContext("chatMoney", records, scopeQuestion(question, 2025));

  it("excludes records outside the question's dates, source kind and topic", () => {
    expect(ids(ask("How much did I spend on flights in March?"))).toEqual(["march-flight"]);
    expect(ids(ask("Which flights did I take?"))).toEqual(["march-flight", "july-flight"]);
  });

  it("reports insufficient evidence instead of sending everything when nothing matches", () => {
    expect(ask("Did I learn the piano?").status).toBe("insufficient");
    expect(ask("What did I spend in November?").status).toBe("insufficient");
  });

  it("only reads 'may' as a month when it is used as one", () => {
    expect(scopeQuestion("What may I have missed?", 2025).dateRange).toBeNull();
    expect(scopeQuestion("What happened in May?", 2025).dateRange).toEqual({
      from: "2025-05-01",
      to: "2025-05-31",
    });
  });
});

describe("data minimisation", () => {
  it("sends only allowed fields, and never database IDs or metadata", () => {
    const record = { ...makeRecord({ amount: 900, currency: "INR" }), metadata: { attendees: "Asha" } };
    const context = ready(buildRecordContext("chat", [record], scopeQuestion("meetings in March", 2025)));
    expect(context.items).toEqual([{ ref: "r1", fields: { occurredOn: "2025-03-14", title: "Team meeting" } }]);
  });

  it("redacts identifiers but keeps dates and ordinary numbers", () => {
    const text =
      "Call +91 98765 43210 or 9876543210, mail asha@example.com, pay asha@okbank, PAN ABCDE1234F, " +
      "Aadhaar 1234 5678 9012, card 4111-1111-1111-1111, https://x.test/?t=1";
    const redacted = redactIdentifiers(text);
    expect(redacted).not.toMatch(/98765|asha|ABCDE|5678|4111|x\.test/);
    expect(redactIdentifiers("On 2025-03-14 I ran 21 km in 125 minutes")).toBe(
      "On 2025-03-14 I ran 21 km in 125 minutes",
    );
  });

  it("redacts before truncating, so no part of an identifier survives the cut", () => {
    const description = `${"x".repeat(490)} asha.verylongname@example.com`;
    const context = ready(
      buildRecordContext("chat", [makeRecord({ description })], scopeQuestion("meeting", 2025)),
    );
    expect(String(context.items[0].fields.description)).not.toContain("asha");
  });
});

describe("limits and sufficiency", () => {
  it("handles a huge unbroken field quickly", () => {
    const start = performance.now();
    buildRecordContext("chat", [makeRecord({ description: "a".repeat(1_000_000) })], scopeQuestion("meeting", 2025));
    expect(performance.now() - start).toBeLessThan(500);
  });

  it("caps size while still covering the whole year", () => {
    const records = makeYear(1200, { description: "d".repeat(400) }).sort((a, b) =>
      a.occurredOn!.localeCompare(b.occurredOn!),
    );
    const context = ready(buildRecordContext("analysis", records));
    expect(context.items.length).toBeLessThanOrEqual(RECORD_POLICIES.analysis.maxRecords);
    expect(context.characters).toBeLessThanOrEqual(RECORD_POLICIES.analysis.maxCharacters);
    expect(context.relevantCount).toBe(1200);
    expect(new Set(context.items.map((item) => String(item.fields.occurredOn).slice(0, 7))).size).toBe(12);
  });

  it("asks for more data when there are too few records or months", () => {
    expect(buildRecordContext("analysis", makeYear(9)).status).toBe("insufficient");
    expect(buildRecordContext("analysis", makeYear(50, { occurredOn: "2025-03-01" })).status).toBe("insufficient");
  });

  it("builds action plans only from insights that have evidence", () => {
    expect(buildActionPlanContext([makeInsight({ evidence: [] })]).status).toBe("insufficient");
    expect(ids(buildActionPlanContext([makeInsight(), makeInsight({ id: "bare", evidence: [] })]))).toEqual([
      "insight-1",
    ]);
  });
});
