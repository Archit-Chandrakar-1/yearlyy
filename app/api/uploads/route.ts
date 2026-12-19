// Responsibility: parse an uploaded file and store its records, without the excluded columns.
import { NextResponse } from "next/server";
import { parseInput, readFormData, withApiErrors } from "@/lib/api-response";
import { assertProjectOwner, requireOwner } from "@/lib/ownership";
import { saveUpload } from "@/lib/uploads";
import { uploadSchema } from "@/lib/validators/upload";

// Success: 201 { dataSource: DataSource }
export const POST = withApiErrors(async (request) => {
  const owner = requireOwner(request);
  const input = parseInput(uploadSchema, await readFormData(request));
  await assertProjectOwner(owner, input.projectId);
  return NextResponse.json({ dataSource: await saveUpload(input) }, { status: 201 });
});
