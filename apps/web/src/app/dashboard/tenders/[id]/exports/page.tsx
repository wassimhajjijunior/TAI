"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/states";
import { createExport, downloadExport, getExports } from "@/lib/api/exports";
import { formatDateTime } from "@/lib/utils";
import type { Export } from "@/types";

const DocIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

function statusVariant(status: Export["status"]) {
  switch (status) {
    case "completed":
      return "success" as const;
    case "failed":
      return "error" as const;
    case "processing":
      return "warning" as const;
    default:
      return "info" as const;
  }
}

export default function ExportsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [exports, setExports] = useState<Export[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      setExports(await getExports(id));
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load exports");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateExport = async () => {
    setCreating(true);
    setActionError(null);
    try {
      const created = await createExport(id);
      setExports((current) => [created, ...current]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }
  if (loadError) {
    return <ErrorState message={loadError} retry={() => void load()} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold font-headline tracking-tight text-ink">Export Documents</h1>
        <p className="text-ink-2 mt-1">Download your response as an editable Word document</p>
      </div>

      {actionError && (
        <div className="p-4 bg-danger-soft text-danger rounded-xl text-sm">
          {actionError}{" "}
          {actionError.includes("Generate a response") && (
            <Link href={`/dashboard/tenders/${id}/response`} className="font-semibold underline">
              Go to Response
            </Link>
          )}
        </div>
      )}

      <Card>
        <CardContent className="p-6 flex flex-col md:flex-row md:items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-brand-soft flex items-center justify-center text-brand shrink-0">
            <DocIcon />
          </div>
          <div className="flex-1">
            <h3 className="font-headline text-base font-bold text-ink">Word document (DOCX)</h3>
            <p className="text-sm text-ink-2">
              Exports your latest draft with title page, response content and source citations.
            </p>
          </div>
          <Button variant="primary" onClick={() => void handleCreateExport()} disabled={creating}>
            {creating ? (
              <>
                <Spinner size="sm" className="mr-2" />
                Creating...
              </>
            ) : (
              "Export latest draft"
            )}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <div className="p-6 border-b border-line-strong/20">
          <h2 className="font-headline text-lg font-bold text-ink">Export History</h2>
        </div>
        <div className="divide-y divide-line-strong/20">
          {exports.length === 0 ? (
            <div className="p-6 text-center text-ink-2">No exports yet.</div>
          ) : (
            exports.map((exportItem) => (
              <div key={exportItem.id} className="p-4 flex items-center justify-between hover:bg-brand-softer transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-brand-soft flex items-center justify-center text-brand">
                    <DocIcon />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">{exportItem.filename}</p>
                    <p className="text-xs text-ink-3">{exportItem.created_at ? formatDateTime(exportItem.created_at) : ""}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={statusVariant(exportItem.status)}>{exportItem.status}</Badge>
                  {exportItem.status === "completed" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        downloadExport(exportItem.id).catch((err: unknown) =>
                          setActionError(err instanceof Error ? err.message : "Download failed"),
                        );
                      }}
                    >
                      Download
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
