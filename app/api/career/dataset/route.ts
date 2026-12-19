// Responsibility: check a career CSV and store its valid rows, replacing any earlier dataset.
import { NextResponse } from "next/server";
import { parseInput, readFormData, withApiErrors } from "@/lib/api-response";
import { getCareerState, saveCareerDataset } from "@/lib/career";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { careerDatasetSchema } from "@/lib/validators/upload";

// Success: 201 CareerState
export const POST = withApiErrors(async (request) => {
  const owner = await requireOwner();
  const { projectId, file } = parseInput(careerDatasetSchema, await readFormData(request));
  await assertProjectOwner(owner, projectId);
  await saveCareerDataset(projectId, file);
  return NextResponse.json(await getCareerState(projectId), { status: 201 });
});
