// Responsibility: parse an uploaded file and return sample rows without storing anything.
import { NextResponse } from "next/server";
import { parseInput, readFormData, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { previewUpload } from "@/lib/uploads";
import { uploadPreviewSchema } from "@/lib/validators/upload";

// Success: 200 UploadPreview
export const POST = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const { projectId, file } = parseInput(uploadPreviewSchema, await readFormData(request));
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await previewUpload(projectId, file));
});
