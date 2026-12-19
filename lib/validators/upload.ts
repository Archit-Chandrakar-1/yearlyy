// Responsibility: Zod schemas for the multipart upload requests.
import { z } from "zod";
import { UPLOAD_KINDS } from "@/lib/constants";

// POST /api/uploads/preview
export const uploadPreviewSchema = z.object({
  projectId: z.uuid(),
  kind: z.enum(UPLOAD_KINDS),
  file: z.instanceof(File, { message: "A file is required" }),
});

// POST /api/career/dataset and POST /api/career/dataset/preview
export const careerDatasetSchema = uploadPreviewSchema.omit({ kind: true });

// POST /api/uploads. Form fields are text, so the list of columns is sent as JSON.
export const uploadSchema = uploadPreviewSchema.extend({
  excludedColumns: z
    .string()
    .transform((text, context) => {
      try {
        return JSON.parse(text) as unknown;
      } catch {
        context.addIssue({ code: "custom", message: "Must be a JSON array" });
        return z.NEVER;
      }
    })
    .pipe(z.array(z.string()).max(100)),
});
