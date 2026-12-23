"use client";

import { ChevronRight, CircleCheck, Download, LayoutDashboard, MessageSquareQuote, PenLine } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { use } from "react";
import { StageTrack } from "@/components/tender/stage-track";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTender } from "@/hooks/use-tender";
import { formatCalendarDay } from "@/lib/tender/facts";
import { cn, getStatusLabel, getStatusVariant } from "@/lib/utils";

const TABS = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/qualification", label: "Qualification", icon: CircleCheck },
  { href: "/ask", label: "Ask", icon: MessageSquareQuote },
  { href: "/response", label: "Response draft", icon: PenLine },
  { href: "/exports", label: "Exports", icon: Download },
];

export default function TenderWorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const pathname = usePathname();
  const { tender, processing } = useTender(id);

  return (
    <div className="space-y-8">
      <header className="space-y-5">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-ink-3">
          <Link href="/dashboard/tenders" className="transition-colors hover:text-ink">
            Tenders
          </Link>
          <ChevronRight className="size-3.5" />
          <span className="truncate text-ink-2">{tender?.filename ?? "Tender"}</span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            {tender ? (
              <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">{tender.filename.replace(/\.pdf$/i, "")}</h1>
            ) : (
              <Skeleton className="h-9 w-80" />
            )}
            {tender?.metadata?.submission_date && (
              <p className="mt-1 text-sm text-ink-3">Submission deadline {formatCalendarDay(tender.metadata.submission_date)}</p>
            )}
          </div>
          {tender && (
            <div className="flex w-full flex-col gap-2 sm:w-64">
              <Badge variant={getStatusVariant(tender.status)} className="self-start sm:self-end">
                {getStatusLabel(tender.status)}
              </Badge>
              {processing && <StageTrack status={tender.status} />}
            </div>
          )}
        </div>

        <nav className="-mx-1 flex gap-1 overflow-x-auto border-b border-line" aria-label="Tender sections">
          {TABS.map(({ href, label, icon: Icon }) => {
            const target = `/dashboard/tenders/${id}${href}`;
            const active = pathname === target;
            return (
              <Link
                key={href}
                href={target}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex shrink-0 items-center gap-2 px-3 pb-3 pt-1 text-sm font-medium transition-colors",
                  active ? "text-ink" : "text-ink-3 hover:text-ink",
                )}
              >
                <Icon className={cn("size-4", active ? "text-brand" : "")} />
                {label}
                {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-ink" aria-hidden="true" />}
              </Link>
            );
          })}
        </nav>
      </header>
      <div>{children}</div>
    </div>
  );
}
