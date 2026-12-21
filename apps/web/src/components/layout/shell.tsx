import { RequireAuth, SessionProvider } from "@/components/auth/session-provider";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";
import { WorkspaceProvider } from "./workspace-provider";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <RequireAuth>
        <WorkspaceProvider>
          <div className="flex min-h-screen bg-paper">
            <Sidebar />
            <main className="flex min-h-screen min-w-0 flex-1 flex-col">
              <TopBar />
              <div className="mx-auto w-full max-w-7xl flex-1 px-5 py-8 lg:px-10 lg:py-10">{children}</div>
            </main>
          </div>
        </WorkspaceProvider>
      </RequireAuth>
    </SessionProvider>
  );
}
