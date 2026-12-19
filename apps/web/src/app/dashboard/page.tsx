"use client";

import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/states";
import { useApi } from "@/hooks/use-api";
import { useTenders } from "@/hooks/use-tender";
import { getSystemHealth } from "@/lib/api/system";
import { isProcessing } from "@/lib/api/normalize";
import { getStatusLabel, getStatusVariant } from "@/lib/utils";

export default function DashboardPage() {
  const { tenders, loading, error, refresh } = useTenders();
  const { data: health, loading: healthLoading } = useApi(getSystemHealth, []);
  const activeCount = tenders.filter(isProcessing).length;
  const healthLabel = healthLoading
    ? "Checking..."
    : health?.status === "healthy"
      ? "All Systems Operational"
      : "Degraded - see Activity";

  if (error) {
    return <ErrorState message={error.message} retry={() => void refresh()} />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold font-headline tracking-tight text-[#131B2E]">
          Dashboard
        </h1>
        <p className="text-[#434655] mt-1">Overview of your tender portfolio and system status</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#004AC6]/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-[#004AC6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686]">Total Tenders</p>
                <p className="text-2xl font-bold text-[#131B2E]">{loading ? "-" : tenders.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#007D55]/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-[#007D55]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686]">System Status</p>
                <p className="text-lg font-bold text-[#131B2E]">{healthLabel}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[#2563EB]/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-[#2563EB]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686]">Active Processing</p>
                <p className="text-2xl font-bold text-[#131B2E]">{activeCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="p-6 border-b border-[#C3C6D7]/20">
            <div className="flex justify-between items-center">
              <h2 className="font-headline text-lg font-bold text-[#131B2E]">Recent Tenders</h2>
              <Link href="/dashboard/tenders" className="text-[#004AC6] text-sm font-semibold hover:underline">View All</Link>
            </div>
          </div>
          <div className="p-6 space-y-4">
            {loading && (
              <div className="flex justify-center py-6">
                <Spinner />
              </div>
            )}
            {!loading && tenders.length === 0 && (
              <p className="text-sm text-[#434655]">No tenders yet. Upload one to get started.</p>
            )}
            {tenders.slice(0, 4).map((tender) => (
              <Link 
                key={tender.id} 
                href={`/dashboard/tenders/${tender.id}/overview`}
                className="flex items-center justify-between p-3 rounded-lg hover:bg-[#F2F3FF] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#EAEDFF] flex items-center justify-center">
                    <svg className="w-5 h-5 text-[#004AC6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#131B2E]">{tender.filename}</p>
                    <p className="text-xs text-[#434655]">{tender.metadata?.submission_date ? `Deadline: ${tender.metadata.submission_date}` : "Deadline not detected"}</p>
                  </div>
                </div>
                <Badge variant={getStatusVariant(tender.status)}>
                  {isProcessing(tender) && <Spinner size="sm" className="mr-1" />}
                  {getStatusLabel(tender.status)}
                </Badge>
              </Link>
            ))}
          </div>
        </Card>

        <Card>
          <div className="p-6 border-b border-[#C3C6D7]/20">
            <h2 className="font-headline text-lg font-bold text-[#131B2E]">Quick Actions</h2>
          </div>
          <div className="p-6 space-y-4">
            <Link
              href="/dashboard/tenders/new"
              className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-[#004AC6] to-[#2563EB] text-white hover:shadow-lg transition-shadow"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <div>
                <p className="font-bold">Upload New Tender</p>
                <p className="text-sm text-white/80">Upload a tender document for AI analysis</p>
              </div>
            </Link>

            <Link
              href="/dashboard/company/profile"
              className="flex items-center gap-4 p-4 rounded-xl border border-[#C3C6D7]/20 hover:bg-[#F2F3FF] transition-colors"
            >
              <svg className="w-6 h-6 text-[#434655]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H4m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <div>
                <p className="font-bold text-[#131B2E]">Company Profile</p>
                <p className="text-sm text-[#434655]">Update your company information</p>
              </div>
            </Link>

            <Link
              href="/dashboard/activity"
              className="flex items-center gap-4 p-4 rounded-xl border border-[#C3C6D7]/20 hover:bg-[#F2F3FF] transition-colors"
            >
              <svg className="w-6 h-6 text-[#434655]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="font-bold text-[#131B2E]">System Status</p>
                <p className="text-sm text-[#434655]">Check the AI pipeline and services</p>
              </div>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}