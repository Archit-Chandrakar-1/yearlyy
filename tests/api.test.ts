import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withApiErrors } from "@/lib/api-response";
import { MAX_UPLOAD_BYTES } from "@/lib/constants";
import { checkUploadFile } from "@/lib/validators/upload-file";

describe("upload validation", () => {
  it.each([
    ["data.csv", 10, true],
    ["DATA.JSON", 10, true],
    ["notes.txt", MAX_UPLOAD_BYTES, true],
    ["notes.txt", MAX_UPLOAD_BYTES + 1, false],
    ["empty.csv", 0, false],
    ["invoice.pdf", 10, false],
    ["data.csv.exe", 10, false],
    ["csv", 10, false],
  ])("%s with %i bytes: accepted is %s", (name, size, accepted) => {
    expect(checkUploadFile({ name, size }).ok).toBe(accepted);
  });
});

describe("API errors", () => {
  afterEach(() => vi.restoreAllMocks());

  it("hides internal details from the response and personal data from the logs", async () => {
    const logs: string[] = [];
    vi.spyOn(console, "error").mockImplementation((line) => void logs.push(line));
    vi.spyOn(console, "info").mockImplementation((line) => void logs.push(line));
    const handler = withApiErrors(async () => {
      throw Object.assign(new Error("duplicate key (title)=(my private diary)"), { code: "23505" });
    });

    const response = await handler(new NextRequest("http://localhost/api/projects/private-id"), {});
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: { code: "INTERNAL_ERROR", message: "Something went wrong" } });
    expect(logs.join()).toContain("23505");
    expect(logs.join()).not.toMatch(/diary|private-id/);
  });
});
