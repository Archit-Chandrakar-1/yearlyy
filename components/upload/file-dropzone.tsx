"use client";
// Responsibility: keyboard-accessible file picker with drag and drop.
import { Upload } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface FileDropzoneProps {
  accept: string;
  hint: string;
  isBusy: boolean;
  onSelect: (file: File) => void;
}

export function FileDropzone({ accept, hint, isBusy, onSelect }: FileDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);

  function select(files: FileList | null) {
    if (files?.[0] && !isBusy) onSelect(files[0]);
  }

  return (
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
      <span className="mt-1 text-dark/75">{hint}</span>
      <input
        type="file"
        accept={accept}
        disabled={isBusy}
        className="sr-only"
        onChange={(event) => {
          select(event.target.files);
          // Lets the same file be chosen again after an error.
          event.target.value = "";
        }}
      />
    </label>
  );
}
