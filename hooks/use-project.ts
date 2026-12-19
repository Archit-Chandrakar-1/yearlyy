"use client";
// Responsibility: reads the current project from ProjectProvider.
import { useContext } from "react";
import { ProjectContext } from "@/components/project/project-provider";

export function useProject() {
  const value = useContext(ProjectContext);
  if (!value) throw new Error("useProject must be used inside ProjectProvider");
  return value;
}
