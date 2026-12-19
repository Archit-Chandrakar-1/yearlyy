import { describe, expect, it, vi } from "vitest";
import { buildActionPlanContext, buildRecordContext, type ContextResult } from "@/lib/ai/context-builder";
import { ACTION_PLAN_POLICY, RECORD_POLICIES } from "@/lib/ai/context-policy";
import { scopeQuestion } from "@/lib/ai/question-scope";
import { redactIdentifiers } from "@/lib/ai/redact";
import { makeInsight, makeRecord, makeYear } from "./helpers/records";

function ready<Context>(result: ContextResult<Context>) {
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

  it.each([
    "Which month was my most productive?",
    "What were my biggest achievements?",
    "What patterns reduced my productivity?",
    "What were my most difficult periods?",
    "What should I improve next year?",
  ])("answers '%s' from a spread of the year, without expenses", (question) => {
    const records = [
      ...makeYear(300).sort((a, b) => a.occurredOn!.localeCompare(b.occurredOn!)),
      ...makeYear(20, { title: "Reduced price shoes", sourceKind: "expenses", amount: 5 }).map((record) => ({ ...record, id: `money-${record.id}` })),
    ];
    const context = ready(buildRecordContext("chatBroad", records, scopeQuestion(question, 2025)));
    expect(context.items).toHaveLength(RECORD_POLICIES.chatBroad.maxRecords);
    expect([...context.idByRef.values()].some((id) => id.startsWith("money"))).toBe(false);
    expect(new Set(context.items.map((item) => String(item.fields.occurredOn).slice(0, 7))).size).toBe(12);
    expect(context.totals?.entriesByMonth["2025-03"]).toBe(25);
  });

  it("totals spending over every match, even those too many to send", () => {
    const records = [
      ...makeYear(100, { sourceKind: "expenses", category: "Food", title: "Snack", amount: 10.1, currency: "INR" }),
      makeRecord({ id: "desk", sourceKind: "expenses", category: "Home", title: "Desk", amount: 900, currency: "INR" }),
    ];
    const context = ready(buildRecordContext("chatMoney", records, scopeQuestion("Where did I spend the most money?", 2025)));
    expect(context.items).toHaveLength(RECORD_POLICIES.chatMoney.maxRecords);
    expect(context.items[0].fields.title).toBe("Desk");
    expect(context.totals?.spending).toEqual([
      { group: "Food", currency: "INR", total: 1010, entries: 100 },
      { group: "Home", currency: "INR", total: 900, entries: 1 },
    ]);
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

  it("hides names everywhere once the wording introduces them, and leaves ordinary words alone", () => {
    const records = [
      makeRecord({ id: "a", title: "Lunch with Asha Rao and Ravi", description: "Met Dr. Mehta in March" }),
      makeRecord({ id: "b", title: "Ravi's birthday meeting", description: "Meeting With Client about the client plan" }),
    ];
    const context = ready(buildRecordContext("chat", records, scopeQuestion("lunch birthday", 2025)));
    const text = JSON.stringify(context.items);
    expect(text).not.toMatch(/Asha|Rao|Ravi|Mehta/);
    expect(text).toContain("[name]'s birthday meeting");
    expect(text).toContain("Meeting With Client");
    expect(text).toContain("in March");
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

  it("ignores a file uploaded twice, but keeps repeats within one file", () => {
    const repeated = { occurredOn: "2025-03-01" };
    const context = ready(
      buildRecordContext(
        "chat",
        [
          makeRecord({ id: "a", ...repeated }),
          makeRecord({ id: "b", ...repeated }),
          makeRecord({ id: "copy", dataSourceId: "source-2", ...repeated }),
        ],
        scopeQuestion("meeting", 2025),
      ),
    );
    expect([...context.idByRef.values()]).toEqual(["a", "b"]);
  });

  it("applies the selected dates and source kinds, keeping undated records", () => {
    const records = [
      ...makeYear(12),
      makeRecord({ id: "undated", occurredOn: null }),
      makeRecord({ id: "old", occurredOn: "2024-12-31" }),
      makeRecord({ id: "expense", sourceKind: "expenses" }),
    ];
    const filter = { dateRange: { from: "2025-01-01", to: "2025-12-31" }, kinds: ["calendar" as const] };
    const selected = ids(buildRecordContext("analysis", records, undefined, filter));
    expect(selected).toHaveLength(13);
    expect(selected).toContain("undated");
    expect(selected).not.toEqual(expect.arrayContaining(["old"]));
    expect(selected).not.toEqual(expect.arrayContaining(["expense"]));
  });

  it("lets the environment tighten the limits but not loosen them", () => {
    vi.stubEnv("AI_MAX_RECORDS", "20");
    expect(ready(buildRecordContext("analysis", makeYear(400))).items).toHaveLength(20);
    vi.stubEnv("AI_MAX_RECORDS", "9999");
    expect(ready(buildRecordContext("analysis", makeYear(400))).items).toHaveLength(300);
    vi.unstubAllEnvs();
  });

  it("asks for more data when there are too few records or months", () => {
    expect(buildRecordContext("analysis", makeYear(9)).status).toBe("insufficient");
    expect(buildRecordContext("analysis", makeYear(50, { occurredOn: "2025-03-01" })).status).toBe("insufficient");
  });

  describe("action plans", () => {
    const cite = (id: string, ...recordIds: string[]) =>
      makeInsight({ id, title: `Insight ${id}`, evidence: recordIds.map((recordId) => ({ recordId, quote: "", reason: "" })) });

    it("use only insights with evidence, and only the records those cite", () => {
      const records = [
        makeRecord({ id: "a", title: "Lunch with Asha", amount: 900 }),
        makeRecord({ id: "b", description: "Call 98765 43210" }),
      ];
      const context = ready(buildActionPlanContext([cite("one", "a", "b"), cite("two", "b"), cite("bare"), cite("gone", "x")], records));
      expect(context.insights.map(({ title, evidence }) => [title, evidence])).toEqual([
        ["Insight one", ["r1", "r2"]],
        ["Insight two", ["r2"]],
      ]);
      expect(JSON.stringify(context.items)).not.toMatch(/Asha|98765|900/);
    });

    it("need at least two supported insights", () => {
      expect(buildActionPlanContext([cite("one", "a")], [makeRecord({ id: "a" })]).status).toBe("insufficient");
    });

    it("stay within the size limits", () => {
      const records = makeYear(200, { description: "d".repeat(480) });
      const insights = Array.from({ length: 20 }, (_, index) =>
        cite(String(index), ...records.slice(index * 5, index * 5 + 5).map(({ id }) => id)),
      );
      const context = ready(buildActionPlanContext(insights, records));
      expect(context.characters).toBeLessThanOrEqual(ACTION_PLAN_POLICY.maxCharacters);
      expect(context.items.length).toBeLessThanOrEqual(ACTION_PLAN_POLICY.maxRecords);
    });
  });

});
