// Responsibility: check a career CSV and report its valid and invalid rows, storing nothing.
import { NextResponse } from "next/server";
import { parseInput, readFormData, withApiErrors } from "@/lib/api-response";
import { previewCareerDataset } from "@/lib/career";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { careerDatasetSchema } from "@/lib/validators/upload";

// Success: 200 CareerPreview
export const POST = withApiErrors(async (request) => {
  const owner = await requireOwner();
  const { projectId, file } = parseInput(careerDatasetSchema, await readFormData(request));
  await assertProjectOwner(owner, projectId);
  return NextResponse.json(await previewCareerDataset(projectId, file));
});
