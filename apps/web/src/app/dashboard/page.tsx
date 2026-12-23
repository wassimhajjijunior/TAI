"use client";

import { ArrowRight, Building2, CircleCheck, FileText, MessageSquareQuote, Plus, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useWorkspace } from "@/components/layout/workspace-provider";
import { StageTrack } from "@/components/tender/stage-track";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/states";
import { useTenders } from "@/hooks/use-tender";
import { formatCalendarDay } from "@/lib/tender/facts";
import { getCompanyProfile } from "@/lib/api/company";
import { isProcessing } from "@/lib/api/normalize";
import { cn, formatDate, getStatusLabel, getStatusVariant } from "@/lib/utils";
import type { CompanyProfile, Tender } from "@/types";

const PROFILE_KEYS: (keyof CompanyProfile)[] = ["name", "address", "certifications", "experience", "annual_revenue", "sectors"];

function profileCompletion(profile: CompanyProfile | null): number {
  if (!profile) return 0;
  return PROFILE_KEYS.filter((key) => String(profile[key] ?? "").trim()).length / PROFILE_KEYS.length;
}

function SetupChecklist({ profile, tenders }: { profile: CompanyProfile | null; tenders: Tender[] }) {
  const qualified = tenders.find((tender) => ["qualified", "completed"].includes(tender.status));
  const steps = [
    {
      done: profileCompletion(profile) >= 0.66,
      title: "Describe your company",
      body: "Registration, certifications, turnover: what tenders check.",
      href: "/dashboard/company/profile",
      icon: Building2,
    },
    {
      done: tenders.length > 0,
      title: "Analyze a first tender",
      body: "Upload a PDF; the verdict is ready in about a minute.",
      href: "/dashboard/tenders/new",
      icon: Upload,
    },
    {
      done: false,
      title: "Ask it a question",
      body: "Deadline, bid security, eligibility: answers cite the clause.",
      href: qualified ? `/dashboard/tenders/${qualified.id}/ask` : "/dashboard/tenders",
      icon: MessageSquareQuote,
      locked: !qualified,
    },
  ];
  const completed = steps.filter((step) => step.done).length;
  if (completed >= 2 && qualified) return null;

  return (
    <section className="rounded-2xl border border-line bg-white p-6 shadow-card" aria-labelledby="setup-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="setup-title" className="font-display text-xl font-semibold text-ink">
            Get your first verdict
          </h2>
          <p className="mt-1 text-sm text-ink-3">Three steps, about five minutes.</p>
        </div>
        <span className="font-mono text-xs text-ink-3">
          {completed}/{steps.length} done
        </span>
      </div>
      <ol className="mt-5 grid gap-3 md:grid-cols-3">
        {steps.map(({ done, title, body, href, icon: Icon, locked }, index) => (
          <li key={title}>
            <Link
              href={href}
              aria-disabled={locked}
              className={cn(
                "group flex h-full flex-col rounded-xl border p-4 transition-colors",
                done ? "border-success/25 bg-success-soft/60" : "border-line hover:border-ink/25 hover:bg-paper",
                locked && "pointer-events-none opacity-55",
              )}
            >
              <span
                className={cn(
                  "grid size-8 place-items-center rounded-lg",
                  done ? "bg-success text-white" : "bg-brand-soft text-brand",
                )}
              >
                {done ? <CircleCheck className="size-4" /> : <Icon className="size-4" />}
              </span>
              <span className="mt-4 text-sm font-semibold text-ink">
                {index + 1}. {title}
              </span>
              <span className="mt-1 text-xs leading-relaxed text-ink-3">{body}</span>
              {!done && !locked && (
                <span className="mt-auto inline-flex items-center gap-1 pt-3 text-xs font-semibold text-brand">
                  Start <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              )}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function TenderRow({ tender }: { tender: Tender }) {
  const processing = isProcessing(tender);
  return (
    <li>
      <Link
        href={`/dashboard/tenders/${tender.id}/overview`}
        className="group grid gap-3 rounded-xl px-4 py-3.5 transition-colors hover:bg-paper sm:grid-cols-[1fr_220px_auto] sm:items-center"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
            <FileText className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink group-hover:text-brand">{tender.filename}</p>
            <p className="text-xs text-ink-3">
              {tender.metadata?.submission_date ? `Deadline ${formatCalendarDay(tender.metadata.submission_date)}` : `Added ${formatDate(tender.created_at)}`}
            </p>
          </div>
        </div>
        {processing ? (
          <StageTrack status={tender.status} />
        ) : (
          <span className="hidden sm:block" />
        )}
        <Badge variant={getStatusVariant(tender.status)}>{getStatusLabel(tender.status)}</Badge>
      </Link>
    </li>
  );
}

export default function DashboardPage() {
  const { workspace } = useWorkspace();
  const { tenders, loading, error, refresh } = useTenders();
  const [profile, setProfile] = useState<CompanyProfile | null>(null);

  useEffect(() => {
    getCompanyProfile()
      .then(setProfile)
      .catch(() => setProfile(null));
  }, []);

  if (error) {
    return <ErrorState message={error.message} retry={() => void refresh()} />;
  }

  const inProgress = tenders.filter(isProcessing);
  const ready = tenders.filter((tender) => ["qualified", "completed"].includes(tender.status));
  const stats = [
    { label: "Tenders", value: tenders.length },
    { label: "Verdict ready", value: ready.length },
    { label: "In analysis", value: inProgress.length },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-ink-3">Workspace</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-ink sm:text-4xl">{workspace?.tenant.name ?? "Overview"}</h1>
        </div>
        <Link
          href="/dashboard/tenders/new"
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-paper shadow-card transition-colors hover:bg-ink/90"
        >
          <Plus className="size-4" /> Analyze a tender
        </Link>
      </div>

      {!loading && <SetupChecklist profile={profile} tenders={tenders} />}

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-line bg-white px-5 py-4 shadow-card">
            <p className="text-xs font-medium text-ink-3">{stat.label}</p>
            {loading ? (
              <Skeleton className="mt-2 h-8 w-10" />
            ) : (
              <p className="mt-1 font-display text-3xl font-bold text-ink">{stat.value}</p>
            )}
          </div>
        ))}
      </div>

      <section className="rounded-2xl border border-line bg-white shadow-card" aria-labelledby="recent-title">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="recent-title" className="font-display text-lg font-semibold text-ink">
            Recent tenders
          </h2>
          <Link href="/dashboard/tenders" className="text-sm font-semibold text-brand hover:underline">
            View all
          </Link>
        </div>
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-12 w-full" />
            ))}
          </div>
        ) : tenders.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-highlight-soft text-ink">
              <Upload className="size-5" />
            </span>
            <p className="mt-4 font-display text-lg font-semibold text-ink">No tenders yet</p>
            <p className="mt-1 max-w-sm text-sm text-ink-3">
              Upload the PDF of a tender you are considering. TAI reads it and tells you whether to bid.
            </p>
            <Link
              href="/dashboard/tenders/new"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-paper hover:bg-ink/90"
            >
              <Upload className="size-4" /> Upload a tender
            </Link>
          </div>
        ) : (
          <ul className="p-2">
            {tenders.slice(0, 6).map((tender) => (
              <TenderRow key={tender.id} tender={tender} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
