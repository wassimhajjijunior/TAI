"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/states";
import { useConfirm } from "@/hooks/use-confirm";
import {
  deleteDraftResponse,
  generateDraftResponse,
  getDraftResponses,
  updateDraftResponse,
} from "@/lib/api/responses";
import { createExport, getExportDownloadUrl } from "@/lib/api/exports";
import { formatDateTime } from "@/lib/utils";
import type { DraftResponse } from "@/types";

/** Numbers drafts oldest = v1 so the list reads like a version history. */
function withVersions(drafts: DraftResponse[]): DraftResponse[] {
  const total = drafts.length;
  return drafts.map((draft, index) => ({
    ...draft,
    version: total - index,
    filename: `Draft v${total - index}`,
  }));
}

export default function ResponsePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { confirm, ConfirmDialog } = useConfirm();
  const [responses, setResponses] = useState<DraftResponse[]>([]);
  const [selectedResponse, setSelectedResponse] = useState<DraftResponse | null>(null);
  const [editContent, setEditContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const select = (draft: DraftResponse | null) => {
    setSelectedResponse(draft);
    setEditContent(draft?.content ?? "");
  };

  const load = useCallback(async () => {
    try {
      const drafts = withVersions(await getDraftResponses(id));
      setResponses(drafts);
      select(drafts[0] ?? null);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load drafts");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const isDirty = selectedResponse !== null && editContent !== selectedResponse.content;

  const handleGenerate = async () => {
    setGenerating(true);
    setActionError(null);
    try {
      const created = await generateDraftResponse(id);
      const drafts = withVersions([created, ...responses]);
      setResponses(drafts);
      select(drafts[0]);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!selectedResponse) return;
    setSaving(true);
    setActionError(null);
    try {
      const saved = await updateDraftResponse(id, selectedResponse.id, editContent);
      const updated = { ...selectedResponse, content: saved.content, updated_at: saved.updated_at };
      setResponses((current) => current.map((r) => (r.id === updated.id ? updated : r)));
      select(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    if (!selectedResponse) return;
    setExporting(true);
    setActionError(null);
    try {
      if (isDirty) await handleSave();
      const created = await createExport(id, selectedResponse.id);
      window.location.href = getExportDownloadUrl(created.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (responseId: string) => {
    const ok = await confirm({
      title: "Delete draft",
      message: "Delete this draft and its exports? This cannot be undone.",
      confirmLabel: "Delete",
      variant: "destructive",
    });
    if (!ok) return;
    setDeleting(responseId);
    setActionError(null);
    try {
      await deleteDraftResponse(id, responseId);
      const remaining = withVersions(responses.filter((r) => r.id !== responseId));
      setResponses(remaining);
      if (selectedResponse?.id === responseId) select(remaining[0] ?? null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to delete draft");
    } finally {
      setDeleting(null);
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
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-extrabold font-headline tracking-tight text-[#131B2E]">
            Draft Responses
          </h1>
          <p className="text-[#434655] mt-1">AI drafts grounded in the tender, ready to edit and export</p>
        </div>
        <Button variant="primary" onClick={() => void handleGenerate()} disabled={generating}>
          {generating ? (
            <>
              <Spinner size="sm" className="mr-2" />
              Generating (up to a minute)...
            </>
          ) : (
            <>
              <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Generate New Response
            </>
          )}
        </Button>
      </div>

      {ConfirmDialog}
      {actionError && (
        <div className="p-4 bg-[#FFDAD6] text-[#BA1A1A] rounded-xl text-sm">{actionError}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <div className="p-4 border-b border-[#C3C6D7]/20">
            <h2 className="font-headline text-sm font-bold text-[#131B2E]">Saved Drafts</h2>
          </div>
          <div className="divide-y divide-[#C3C6D7]/20 max-h-[500px] overflow-y-auto">
            {responses.length === 0 ? (
              <div className="p-4 text-center text-sm text-[#434655]">
                No drafts yet. Generate a response to get started.
              </div>
            ) : (
              responses.map((response) => (
                <div
                  key={response.id}
                  className={`p-4 cursor-pointer hover:bg-[#F2F3FF] transition-colors ${
                    selectedResponse?.id === response.id ? "bg-[#F2F3FF]" : ""
                  }`}
                  onClick={() => {
                    setSelectedResponse(response);
                    setEditContent(response.content);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setSelectedResponse(response);
                      setEditContent(response.content);
                    }
                  }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#131B2E] truncate">{response.filename}</p>
                      <p className="text-xs text-[#737686] mt-1">{formatDateTime(response.updated_at)}</p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDelete(response.id);
                      }}
                      className="p-1 text-[#737686] hover:text-[#BA1A1A] transition-colors"
                      disabled={deleting === response.id}
                      aria-label="Delete draft"
                    >
                      {deleting === response.id ? (
                        <Spinner size="sm" />
                      ) : (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          {selectedResponse ? (
            <CardContent className="p-6 space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="font-headline text-lg font-bold text-[#131B2E]">{selectedResponse.filename}</h2>
                  <p className="text-sm text-[#737686]">
                    Last edited {formatDateTime(selectedResponse.updated_at)}
                    {isDirty && <span className="text-[#B45309] font-semibold"> · Unsaved changes</span>}
                  </p>
                </div>
                <div className="flex gap-2">
                <Button variant="secondary" onClick={() => void handleExport()} disabled={exporting || saving}>
                  {exporting ? (
                    <>
                      <Spinner size="sm" className="mr-2" />
                      Exporting...
                    </>
                  ) : (
                    "Download DOCX"
                  )}
                </Button>
                <Button variant="primary" onClick={() => void handleSave()} disabled={saving || !isDirty}>
                  {saving ? (
                    <>
                      <Spinner size="sm" className="mr-2" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      Save Changes
                    </>
                  )}
                </Button>
                </div>
              </div>
              <Textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="min-h-[400px] font-mono text-sm"
                placeholder="Response content will appear here..."
              />
              <p className="text-xs text-[#737686]">
                Review and edit the draft before submitting. Citations like [Excerpt 3] point to the tender passages the AI used.{" "}
                <Link href={`/dashboard/tenders/${id}/exports`} className="text-[#004AC6] hover:underline">
                  See all exports
                </Link>
              </p>
            </CardContent>
          ) : (
            <CardContent className="p-6">
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-16 h-16 rounded-full bg-[#EAEDFF] flex items-center justify-center mb-4">
                  <svg className="w-8 h-8 text-[#004AC6]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <h3 className="font-headline text-lg font-bold text-[#131B2E] mb-2">Select a draft to edit</h3>
                <p className="text-sm text-[#434655] max-w-md">
                  Choose a draft from the list, or generate a new response to get started.
                </p>
              </div>
            </CardContent>
          )}
        </Card>
      </div>
    </div>
  );
}
