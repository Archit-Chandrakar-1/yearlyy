// Responsibility: data upload and preview page.
import type { Metadata } from "next";
import { UploadWorkspace } from "@/components/upload/upload-workspace";

export const metadata: Metadata = { title: "Upload Data" };

export default function UploadPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Upload your data</h1>
      <UploadWorkspace />
    </div>
  );
}
