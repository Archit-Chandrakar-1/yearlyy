"use client";
// Responsibility: asks what kind of data is being added, then for the file.
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { FileDropzone } from "@/components/upload/file-dropzone";
import { UPLOAD_KINDS } from "@/lib/constants";
import { SOURCE_KIND_LABELS } from "@/lib/labels";
import type { DataSourceKind } from "@/lib/types";

interface UploadDropzoneProps {
  isBusy: boolean;
  onSelect: (file: File, kind: DataSourceKind) => void;
}

export function UploadDropzone({ isBusy, onSelect }: UploadDropzoneProps) {
  const [kind, setKind] = useState<DataSourceKind>("calendar");


  return (
    <Card className="space-y-6">
      <div className="max-w-xs">
        <label htmlFor="kind" className="mb-2 block font-medium">
          What are you adding?
        </label>
        <Select id="kind" value={kind} onChange={(event) => setKind(event.target.value as DataSourceKind)}>
          {UPLOAD_KINDS.map((option) => (
            <option key={option} value={option}>
              {SOURCE_KIND_LABELS[option]}
            </option>
          ))}
        </Select>
      </div>

      <FileDropzone
        accept=".csv,.json,.txt"
        hint="CSV, JSON or TXT, up to 4 MB"
        isBusy={isBusy}
        onSelect={(file) => onSelect(file, kind)}
      />
      <p className="text-sm text-dark/75">
        You’ll see a preview before anything is saved. The file itself is never kept.
      </p>
    </Card>
  );
}
