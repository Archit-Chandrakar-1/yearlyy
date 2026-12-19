// Responsibility: data upload and preview page.
import type { Metadata } from "next";
import { DataSourceCard } from "@/components/upload/data-source-card";
import { FilePreview } from "@/components/upload/file-preview";
import { UploadDropzone } from "@/components/upload/upload-dropzone";

export const metadata: Metadata = { title: "Upload Data" };

export default function UploadPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-title font-semibold">Upload your data</h1>
      <UploadDropzone />
      <FilePreview />
      <DataSourceCard />
    </div>
  );
}
