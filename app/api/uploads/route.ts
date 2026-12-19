// Responsibility: parse an uploaded file and store its records. The raw file is never stored.
import { ApiError, notImplemented, parseInput, readFormData, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { checkUploadFile, uploadRequestSchema } from "@/lib/validators/upload";

// Success: 201 { dataSource: DataSource }
export const POST = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const { projectId, file } = parseInput(uploadRequestSchema, await readFormData(request));
  const check = checkUploadFile(file);
  if (!check.ok) throw new ApiError(check.code, check.message);
  await assertProjectOwner(owner, projectId);
  // Next: parse by check.format, normalise, store source and records.
  throw notImplemented("File upload", 201);
});
