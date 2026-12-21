"use client";

import { Menu, Plus, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { isActivePath, NAV_ITEMS, NavLinks, UserCard } from "@/components/layout/sidebar";
import { useWorkspace } from "@/components/layout/workspace-provider";

function sectionTitle(pathname: string): string {
  if (pathname.startsWith("/dashboard/tenders/new")) return "Analyze a tender";
  if (/^\/dashboard\/tenders\/[^/]+/.test(pathname)) return "Tender";
  const match = [...NAV_ITEMS].reverse().find((item) => isActivePath(pathname, item.href));
  return match?.label ?? "Overview";
}

export function TopBar() {
  const pathname = usePathname();
  const { workspace } = useWorkspace();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {workspace?.is_demo && (
        <div className="flex items-center justify-center gap-2 bg-ink px-4 py-2 text-center text-xs text-paper/85">
          <span className="rounded-sm bg-highlight px-1.5 py-0.5 font-mono text-[0.65rem] font-medium uppercase text-ink">Demo</span>
          You are exploring a shared demo workspace.
          <Link href="/register" className="font-semibold text-highlight underline-offset-4 hover:underline">
            Create your own workspace
          </Link>
        </div>
      )}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-4 border-b border-line bg-paper/85 px-5 backdrop-blur-md lg:px-10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="grid size-9 place-items-center rounded-lg border border-line bg-white text-ink-2 lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
          >
            <Menu className="size-[18px]" />
          </button>
          <div className="lg:hidden">
            <Logo href="/dashboard" subtitle={false} />
          </div>
          <p className="hidden font-display text-lg font-semibold text-ink lg:block">{sectionTitle(pathname)}</p>
        </div>
        <div className="flex items-center gap-3">
          {workspace && (
            <span className="hidden items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink-2 sm:inline-flex">
              <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
              {workspace.tenant.name}
            </span>
          )}
          <Link
            href="/dashboard/tenders/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-paper transition-colors hover:bg-ink/90 lg:hidden"
          >
            <Plus className="size-4" />
            New
          </Link>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-ink/40 backdrop-blur-sm animate-in fade-in"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col gap-6 bg-paper p-5 shadow-lift animate-in slide-in-from-left duration-300">
            <div className="flex items-center justify-between">
              <Logo href="/dashboard" />
              <button
                type="button"
                className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-white"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
              >
                <X className="size-[18px]" />
              </button>
            </div>
            <NavLinks onNavigate={() => setOpen(false)} />
            <div className="mt-auto">
              <UserCard />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
