// Responsibility: validation of upload requests and files. Safe to import from client
// components, so the dropzone can reject a bad file before sending it.
import { z } from "zod";
import { DATA_SOURCE_KINDS, FILE_FORMATS, MAX_UPLOAD_BYTES } from "@/lib/constants";
import type { ApiErrorCode, FileFormat } from "@/lib/types";

// Multipart fields for POST /api/uploads and POST /api/uploads/preview
export const uploadRequestSchema = z.object({
  projectId: z.uuid(),
  kind: z.enum(DATA_SOURCE_KINDS),
  file: z.instanceof(File, { message: "A file is required" }),
});

type FileCheck =
  | { ok: true; format: FileFormat }
  | { ok: false; code: ApiErrorCode; message: string };

/**
 * Checks size and extension. The browser-supplied MIME type is ignored because it varies by
 * operating system for CSV; the parsers are what confirm the content is really valid.
 */
export function checkUploadFile(file: Pick<File, "name" | "size">): FileCheck {
  const extension = file.name.split(".").pop()?.toLowerCase();
  const format = FILE_FORMATS.find((candidate) => candidate === extension);

  if (!format) {
    return {
      ok: false,
      code: "UNSUPPORTED_FILE_TYPE",
      message: "Only CSV, JSON and TXT files are supported",
    };
  }
  if (file.size === 0) {
    return { ok: false, code: "VALIDATION_ERROR", message: "The file is empty" };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, code: "FILE_TOO_LARGE", message: "Files must be 4 MB or smaller" };
  }
  return { ok: true, format };
}
