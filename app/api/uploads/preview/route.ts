// Responsibility: parse an uploaded file and return sample records without storing anything.
import { ApiError, notImplemented, parseInput, readFormData, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { checkUploadFile, uploadRequestSchema } from "@/lib/validators/upload";

// Success: 200 { records: NormalizedRecordDraft[], totalRecords: number }
export const POST = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const { projectId, file } = parseInput(uploadRequestSchema, await readFormData(request));
  const check = checkUploadFile(file);
  if (!check.ok) throw new ApiError(check.code, check.message);
  await assertProjectOwner(owner, projectId);
  // Next: parse by check.format, normalise, return the first rows.
  throw notImplemented("Upload preview", 200);
});
