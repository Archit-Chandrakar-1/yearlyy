// Responsibility: records that the logged-in user is 18 or older.
import { parseInput, readJson, withApiErrors } from "@/lib/api-response";
import { confirmAge, requireLogin } from "@/lib/ownership";
import { ageConfirmationSchema } from "@/lib/validators/project";

// Success: 200 { ageConfirmed: true }
export const POST = withApiErrors(async (request) => {
  const owner = await requireLogin();
  parseInput(ageConfirmationSchema, await readJson(request));
  await confirmAge(owner);
  return Response.json({ ageConfirmed: true });
});
