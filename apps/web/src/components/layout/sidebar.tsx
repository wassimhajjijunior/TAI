"use client";

import { Activity, Building2, ChevronsLeft, FolderOpen, LayoutDashboard, LogOut, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useSession } from "@/components/auth/session-provider";
import { Logo, LogoMark } from "@/components/brand/logo";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/tenders", label: "Tenders", icon: FolderOpen },
  { href: "/dashboard/company/profile", label: "Company profile", icon: Building2 },
  { href: "/dashboard/activity", label: "System status", icon: Activity },
] as const;

export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || (href !== "/dashboard" && pathname.startsWith(href));
}

export function NavLinks({ collapsed = false, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActivePath(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            title={collapsed ? label : undefined}
            className={cn(
              "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-white text-ink shadow-card" : "text-ink-2 hover:bg-white/60 hover:text-ink",
              collapsed && "justify-center px-0",
            )}
          >
            {active && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-highlight" aria-hidden="true" />}
            <Icon className={cn("size-[18px] shrink-0", active ? "text-brand" : "text-ink-3 group-hover:text-ink-2")} />
            {!collapsed && label}
          </Link>
        );
      })}
    </nav>
  );
}

export function UserCard({ collapsed = false }: { collapsed?: boolean }) {
  const { user, signOut } = useSession();
  const { workspace } = useWorkspace();
  const router = useRouter();
  const email = user?.email ?? "";
  const initials = (workspace?.tenant.name || email || "?").slice(0, 2).toUpperCase();

  async function handleSignOut() {
    await signOut();
    router.replace("/login?reason=signed-out");
  }

  return (
    <div className={cn("flex items-center gap-3 rounded-xl border border-line bg-white p-2.5", collapsed && "flex-col p-2")}>
      <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-ink font-display text-sm font-bold text-highlight">
        {initials}
      </div>
      {!collapsed && (
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{workspace?.tenant.name ?? "Your workspace"}</p>
          <p className="truncate text-xs text-ink-3">{email}</p>
        </div>
      )}
      <button
        type="button"
        onClick={handleSignOut}
        className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-danger-soft hover:text-danger"
        title="Sign out"
        aria-label="Sign out"
      >
        <LogOut className="size-4" />
      </button>
    </div>
  );
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-screen shrink-0 flex-col gap-6 border-r border-line bg-brand-softer/70 py-5 transition-[width] duration-300 lg:flex",
        collapsed ? "w-[76px] px-3" : "w-64 px-4",
      )}
    >
      <div className={cn("flex items-center", collapsed ? "justify-center" : "justify-between px-1")}>
        {collapsed ? <LogoMark /> : <Logo href="/dashboard" />}
      </div>

      <Link
        href="/dashboard/tenders/new"
        title={collapsed ? "Analyze a tender" : undefined}
        className={cn(
          "flex items-center justify-center gap-2 rounded-xl bg-ink py-2.5 text-sm font-semibold text-paper shadow-card transition-all hover:bg-ink/90 active:scale-[0.98]",
          collapsed ? "px-0" : "px-4",
        )}
      >
        <Plus className="size-4" />
        {!collapsed && "Analyze a tender"}
      </Link>

      <NavLinks collapsed={collapsed} />

      <div className="mt-auto flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-ink-3 transition-colors hover:text-ink",
            collapsed && "justify-center px-0",
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronsLeft className={cn("size-4 transition-transform duration-300", collapsed && "rotate-180")} />
          {!collapsed && "Collapse"}
        </button>
        <UserCard collapsed={collapsed} />
      </div>
    </aside>
  );
}
