"use client";
// Responsibility: loads the current project once and shares it with every project page.
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiRequest, toErrorDetails } from "@/lib/api-client";
import type { AsyncState, Coverage, DataSource, Project } from "@/lib/types";

export interface ProjectData {
  project: Project;
  dataSources: DataSource[];
  coverage: Coverage | null;
}

interface ProjectContextValue {
  projectId: string;
  state: AsyncState<ProjectData>;
  /** Fetches the project again, keeping the current data on screen meanwhile. */
  reload: () => Promise<void>;
}

export const ProjectContext = createContext<ProjectContextValue | null>(null);

export function ProjectProvider({ projectId, children }: { projectId: string; children: ReactNode }) {
  const [state, setState] = useState<AsyncState<ProjectData>>({ status: "loading" });

  const reload = useCallback(async () => {
    try {
      const data = await apiRequest<ProjectData>(`/api/projects/${projectId}`);
      setState({ status: "success", data });
    } catch (error) {
      setState({ status: "error", error: toErrorDetails(error) });
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo(() => ({ projectId, state, reload }), [projectId, state, reload]);
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}
