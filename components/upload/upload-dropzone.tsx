"use client";
// Responsibility: file picker and drag-and-drop area, with the type of data being uploaded.
import { Upload } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { DATA_SOURCE_KINDS } from "@/lib/constants";
import { SOURCE_KIND_LABELS } from "@/lib/labels";
import type { DataSourceKind } from "@/lib/types";
import { cn } from "@/lib/utils";

interface UploadDropzoneProps {
  isBusy: boolean;
  onSelect: (file: File, kind: DataSourceKind) => void;
}

export function UploadDropzone({ isBusy, onSelect }: UploadDropzoneProps) {
  const [kind, setKind] = useState<DataSourceKind>("calendar");
  const [isDragging, setIsDragging] = useState(false);

  function select(files: FileList | null) {
    if (files?.[0] && !isBusy) onSelect(files[0], kind);
  }

  return (
    <Card className="space-y-6">
      <div className="max-w-xs">
        <label htmlFor="kind" className="mb-2 block font-medium">
          What are you adding?
        </label>
        <Select id="kind" value={kind} onChange={(event) => setKind(event.target.value as DataSourceKind)}>
          {DATA_SOURCE_KINDS.map((option) => (
            <option key={option} value={option}>
              {SOURCE_KIND_LABELS[option]}
            </option>
          ))}
        </Select>
      </div>

      <label
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          select(event.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center rounded-card border-2 border-dashed border-dark/40 px-6 py-12 text-center transition-colors duration-base ease-smooth hover:bg-dark/5 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4",
          isDragging && "bg-primary/15",
        )}
      >
        <Upload aria-hidden className="h-8 w-8" />
        <span className="mt-4 text-lg font-semibold">
          {isBusy ? "Reading your file…" : "Choose a file or drop it here"}
        </span>
        <span className="mt-1 text-dark/75">CSV, JSON or TXT, up to 4 MB</span>
        <input
          type="file"
          accept=".csv,.json,.txt"
          disabled={isBusy}
          className="sr-only"
          onChange={(event) => {
            select(event.target.files);
            // Lets the same file be chosen again after an error.
            event.target.value = "";
          }}
        />
      </label>
      <p className="text-sm text-dark/75">
        You’ll see a preview before anything is saved. The file itself is never kept.
      </p>
    </Card>
  );
}
