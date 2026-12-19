import { describe, expect, it } from "vitest";
import { isSensitiveColumn, normalizeRecords } from "@/lib/parsers/normalize-records";
import { parseFile } from "@/lib/parsers/parse-file";

const parse = async (name: string, content: string | Uint8Array<ArrayBuffer>) =>
  normalizeRecords((await parseFile(new File([content], name))).rows);

describe("CSV", () => {
  it("maps columns, day-first dates, amounts and unrecognised columns", async () => {
    const [first, second] = await parse(
      "a.csv",
      '\uFEFFDate,Merchant,Amount,Category,Mode\n14/03/2025,Cafe,"₹1,250.50",Food,Card\n02/04/2025,Refund,(300),,\n',
    );
    expect(first).toEqual({
      sourceRow: 1,
      occurredOn: "2025-03-14",
      title: "Cafe",
      description: "Mode: Card",
      category: "Food",
      amount: 1250.5,
      currency: "INR",
      metadata: {},
    });
    expect(second).toMatchObject({ occurredOn: "2025-04-02", amount: -300, category: null, description: null });
  });

  it("reads month-first dates when a value proves the order", async () => {
    const records = await parse("a.csv", "date,title\n03/04/2025,One\n03/25/2025,Two\n");
    expect(records.map((record) => record.occurredOn)).toEqual(["2025-03-04", "2025-03-25"]);
  });

  it("keeps rows whose date is impossible, but without a date", async () => {
    expect(await parse("a.csv", "date,title\n2025-02-30,One\n")).toMatchObject([{ occurredOn: null, title: "One" }]);
  });
});

describe("JSON and TXT", () => {
  it("reads a nested calendar export", async () => {
    const json = JSON.stringify({ kind: "calendar", items: [{ summary: "Standup", start: { dateTime: "2025-05-01T09:00:00Z" } }] });
    expect(await parse("a.json", json)).toMatchObject([{ occurredOn: "2025-05-01", title: "Standup" }]);
  });

  it("splits a journal into dated entries, even after an introduction", async () => {
    const records = await parse("a.txt", "My journal\n\n14 March 2025\nRan 5 km.\n\nFelt good.\n\n2025-04-02: Rested\n");
    expect(records.map(({ occurredOn, title }) => [occurredOn, title])).toEqual([
      [null, "My journal"],
      ["2025-03-14", "Ran 5 km.\n\nFelt good."],
      ["2025-04-02", "Rested"],
    ]);
  });
});

describe("rejected files", () => {
  it.each([
    ["broken.json", "{oops"],
    ["no-list.json", '{"a": 1}'],
    ["quotes.csv", 'title\n"never closed\n'],
    ["header-only.csv", "date,title\n"],
    ["binary.csv", new Uint8Array([0x50, 0x4b, 0xff, 0xfe])],
    ["nulls.txt", "a\0b"],
    ["too-many.csv", `title\n${"x\n".repeat(5001)}`],
  ])("%s", async (name, content) => {
    await expect(parse(name, content)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });
});

it("recognises columns that are likely to hold personal details", () => {
  expect(["Attendees", "E-mail", "organizer.email", "phoneNumber", "Home address"].every(isSensitiveColumn)).toBe(true);
  expect(["Title", "Category", "Company", "Amount"].some(isSensitiveColumn)).toBe(false);
});
