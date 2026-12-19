// Responsibility: file size and extension checks, shared by the server and the dropzone. Kept
// apart from the Zod schemas so the browser does not have to download Zod.
import { FILE_FORMATS, MAX_UPLOAD_BYTES } from "@/lib/constants";
import type { ApiErrorCode, FileFormat } from "@/lib/types";

type FileCheck =
  | { ok: true; format: FileFormat }
  | { ok: false; code: ApiErrorCode; message: string };

/**
 * Checks size and extension. The browser-supplied MIME type is ignored because it varies by
 * operating system for CSV; the parsers are what confirm the content is really valid.
 */
export function checkUploadFile(file: Pick<File, "name" | "size">): FileCheck {
  const extension = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase();
  const format = FILE_FORMATS.find((candidate) => candidate === extension);

  if (!format) {
    return {
      ok: false,
      code: "UNSUPPORTED_FILE_TYPE",
      message: "Only CSV, JSON and TXT files are supported. Save a spreadsheet as CSV first.",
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
