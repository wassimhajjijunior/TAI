"use client";

import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { getMe, type Workspace } from "@/lib/api/me";

type WorkspaceState = {
  workspace: Workspace | null;
  error: string | null;
};

const WorkspaceContext = createContext<WorkspaceState>({ workspace: null, error: null });

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WorkspaceState>({ workspace: null, error: null });

  useEffect(() => {
    let mounted = true;
    getMe()
      .then((workspace) => mounted && setState({ workspace, error: null }))
      .catch((error: unknown) =>
        mounted && setState({ workspace: null, error: error instanceof Error ? error.message : "Workspace unavailable" }),
      );
    return () => {
      mounted = false;
    };
  }, []);

  return <WorkspaceContext.Provider value={state}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceState {
  return useContext(WorkspaceContext);
}
