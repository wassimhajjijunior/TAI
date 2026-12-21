"use client";

import { useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { useConfirm } from "@/hooks/use-confirm";
import { useTenders } from "@/hooks/use-tender";
import { deleteTender } from "@/lib/api/tenders";
import { isProcessing } from "@/lib/api/normalize";
import { formatBytes, formatDate, getStatusLabel, getStatusVariant } from "@/lib/utils";
import type { Tender } from "@/types";

export default function TendersPage() {
  const { tenders, setTenders, loading, error, refresh } = useTenders();
  const { confirm, ConfirmDialog } = useConfirm();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleDelete = async (tender: Tender) => {
    const ok = await confirm({
      title: "Delete tender",
      message: `Delete "${tender.filename}" and everything generated from it (analysis, drafts, exports)? This cannot be undone.`,
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (!ok) return;
    setDeleting(tender.id);
    setActionError(null);
    try {
      await deleteTender(tender.id);
      setTenders((current) => current.filter((item) => item.id !== tender.id));
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete tender");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      {ConfirmDialog}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-extrabold font-headline tracking-tight text-ink">
            Tender Library
          </h1>
          <p className="text-ink-2 mt-1">Manage and track all your tender documents</p>
        </div>
        <Link href="/dashboard/tenders/new">
          <Button variant="primary">
            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Upload Tender
          </Button>
        </Link>
      </div>

      {actionError && (
        <div className="p-4 bg-danger-soft text-danger rounded-xl text-sm">{actionError}</div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Spinner size="lg" />
        </div>
      ) : error ? (
        <ErrorState message={error.message} retry={() => void refresh()} />
      ) : tenders.length === 0 ? (
        <EmptyState
          title="No tenders yet"
          description="Upload your first tender document to get started with AI-powered analysis and response generation."
          action={
            <Link href="/dashboard/tenders/new">
              <Button variant="primary">Upload Your First Tender</Button>
            </Link>
          }
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-line-strong/20">
                  <th className="text-left p-4 text-[10px] uppercase tracking-wider font-bold text-ink-3">Filename</th>
                  <th className="text-left p-4 text-[10px] uppercase tracking-wider font-bold text-ink-3">Status</th>
                  <th className="text-left p-4 text-[10px] uppercase tracking-wider font-bold text-ink-3">Deadline</th>
                  <th className="text-left p-4 text-[10px] uppercase tracking-wider font-bold text-ink-3">Size</th>
                  <th className="text-left p-4 text-[10px] uppercase tracking-wider font-bold text-ink-3">Uploaded</th>
                  <th className="text-right p-4 text-[10px] uppercase tracking-wider font-bold text-ink-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-strong/20">
                {tenders.map((tender) => (
                  <tr key={tender.id} className="hover:bg-brand-softer transition-colors">
                    <td className="p-4">
                      <Link href={`/dashboard/tenders/${tender.id}/overview`} className="font-medium text-ink hover:text-brand">
                        {tender.filename}
                      </Link>
                    </td>
                    <td className="p-4">
                      <Badge variant={getStatusVariant(tender.status)}>
                        {isProcessing(tender) && <Spinner size="sm" className="mr-1" />}
                        {getStatusLabel(tender.status)}
                      </Badge>
                    </td>
                    <td className="p-4 text-sm text-ink-2">{tender.metadata?.submission_date || "-"}</td>
                    <td className="p-4 text-sm text-ink-2">{tender.file_size ? formatBytes(tender.file_size) : "-"}</td>
                    <td className="p-4 text-sm text-ink-2">{formatDate(tender.created_at)}</td>
                    <td className="p-4 text-right whitespace-nowrap">
                      <Link href={`/dashboard/tenders/${tender.id}/overview`}>
                        <Button variant="ghost" size="sm">View</Button>
                      </Link>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void handleDelete(tender)}
                        disabled={deleting === tender.id}
                      >
                        {deleting === tender.id ? <Spinner size="sm" /> : "Delete"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
