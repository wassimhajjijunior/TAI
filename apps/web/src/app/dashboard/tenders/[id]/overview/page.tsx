"use client";

import { use } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/states";
import { useApi } from "@/hooks/use-api";
import { useTender } from "@/hooks/use-tender";
import { getComplianceScore } from "@/lib/api/compliance";
import { STAGE_DESCRIPTIONS, TENDER_STAGES } from "@/lib/api/normalize";
import { formatBytes, formatDateTime, getStatusLabel, getStatusVariant } from "@/lib/utils";
import type { Tender } from "@/types";

const ANALYSIS_DONE = new Set(["qualified", "generating", "completed"]);

const FACTS: Array<{ key: "submission_date" | "budget" | "country" | "category" | "language"; evidenceKey: string; label: string }> = [
  { key: "submission_date", evidenceKey: "deadline", label: "Submission deadline" },
  { key: "budget", evidenceKey: "budget", label: "Budget" },
  { key: "country", evidenceKey: "country", label: "Country" },
  { key: "category", evidenceKey: "category", label: "Category" },
  { key: "language", evidenceKey: "language", label: "Document language" },
];

function failedStageLabel(rawStatus?: string): string {
  if (!rawStatus) return "processing";
  const stage = rawStatus.replace(/_failed$/, "");
  const labels: Record<string, string> = {
    ocr: "reading the document (OCR)",
    nlp: "extracting key facts",
    embedding: "indexing for search",
    compliance: "the qualification check",
  };
  return labels[stage] ?? stage;
}

function ProcessingTracker({ tender }: { tender: Tender }) {
  const currentIndex = TENDER_STAGES.indexOf(tender.status);
  return (
    <Card>
      <CardContent>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-headline text-lg font-bold text-[#131B2E]">Processing</h2>
          <span className="text-xs text-[#737686]">Updates automatically</span>
        </div>
        <div className="space-y-4">
          {TENDER_STAGES.slice(1).map((stage) => {
            const index = TENDER_STAGES.indexOf(stage);
            const isComplete = index < currentIndex;
            const isCurrent = index === currentIndex;
            return (
              <div key={stage} className="flex items-center gap-4">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    isComplete
                      ? "bg-[#007D55] text-white"
                      : isCurrent
                        ? "bg-[#004AC6] text-white"
                        : "bg-[#EAEDFF] text-[#737686]"
                  }`}
                >
                  {isComplete ? (
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : isCurrent ? (
                    <Spinner size="sm" className="text-white" />
                  ) : (
                    <span className="text-xs font-bold">{index}</span>
                  )}
                </div>
                <div className="flex-1">
                  <p className={`text-sm font-semibold ${isCurrent ? "text-[#004AC6]" : "text-[#131B2E]"}`}>
                    {getStatusLabel(stage)}
                  </p>
                  <p className="text-xs text-[#737686]">{STAGE_DESCRIPTIONS[stage]}</p>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function QualificationSummary({ tenderId }: { tenderId: string }) {
  const { data: score, loading, error } = useApi(() => getComplianceScore(tenderId), [tenderId]);

  if (loading) {
    return (
      <Card>
        <CardContent className="flex justify-center py-8">
          <Spinner />
        </CardContent>
      </Card>
    );
  }
  if (error || !score) return null;

  const decision = score.go_no_go ?? "review";
  const decisionStyles = {
    go: { label: "GO", text: "You meet the main eligibility criteria.", className: "bg-[#007D55]/10 text-[#007D55]" },
    review: { label: "REVIEW", text: "Some criteria need a closer look before bidding.", className: "bg-[#B45309]/10 text-[#B45309]" },
    "no-go": { label: "NO-GO", text: "Key eligibility criteria are not met.", className: "bg-[#BA1A1A]/10 text-[#BA1A1A]" },
  }[decision];

  return (
    <Card>
      <CardContent>
        <div className="flex flex-col md:flex-row md:items-center gap-6">
          <div className={`rounded-2xl px-6 py-4 text-center ${decisionStyles.className}`}>
            <p className="text-3xl font-extrabold font-headline">{decisionStyles.label}</p>
            <p className="text-[10px] uppercase tracking-wider font-bold mt-1">Bid decision</p>
          </div>
          <div className="flex-1">
            <h2 className="font-headline text-lg font-bold text-[#131B2E]">Qualification</h2>
            <p className="text-sm text-[#434655] mt-1">{decisionStyles.text}</p>
            <p className="text-sm text-[#434655] mt-2">
              Score <span className="font-bold text-[#131B2E]">{score.eligibility_score != null ? `${Math.round(score.eligibility_score)}%` : "-"}</span>
              {" · "}
              <span className="font-bold text-[#131B2E]">{score.met_requirements}</span> of{" "}
              <span className="font-bold text-[#131B2E]">{score.total_requirements}</span> requirements met
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Link href={`/dashboard/tenders/${tenderId}/qualification`}>
              <Button variant="secondary" size="sm" className="w-full">See checklist</Button>
            </Link>
            <Link href={`/dashboard/tenders/${tenderId}/response`}>
              <Button variant="primary" size="sm" className="w-full">Draft response</Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function TenderOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { tender, loading, error, processing, refresh } = useTender(id);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }
  if (error || !tender) {
    return <ErrorState message={error?.message ?? "Tender not found"} retry={() => void refresh()} />;
  }

  const analysisDone = ANALYSIS_DONE.has(tender.status);
  const metadata = tender.metadata;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start gap-4">
        <div>
          <h1 className="text-2xl font-extrabold font-headline tracking-tight text-[#131B2E] break-all">
            {tender.filename}
          </h1>
          <div className="flex items-center gap-4 mt-2">
            <Badge variant={getStatusVariant(tender.status)}>
              {processing && <Spinner size="sm" className="mr-1" />}
              {getStatusLabel(tender.status)}
            </Badge>
            <span className="text-sm text-[#737686]">Uploaded {formatDateTime(tender.created_at)}</span>
            {tender.file_size ? <span className="text-sm text-[#737686]">{formatBytes(tender.file_size)}</span> : null}
          </div>
        </div>
        {analysisDone && (
          <div className="flex gap-3 shrink-0">
            <Link href={`/dashboard/tenders/${id}/ask`}>
              <Button variant="secondary" size="sm">Ask a question</Button>
            </Link>
            <Link href={`/dashboard/tenders/${id}/response`}>
              <Button variant="primary" size="sm">
                {tender.status === "completed" ? "Open draft response" : "Draft a response"}
              </Button>
            </Link>
          </div>
        )}
      </div>

      {tender.status === "failed" && (
        <Card>
          <CardContent>
            <h2 className="font-headline text-lg font-bold text-[#BA1A1A]">Processing failed</h2>
            <p className="text-sm text-[#434655] mt-1">
              Something went wrong while {failedStageLabel(tender.raw_status)}. Delete this tender and upload it again.
              If it keeps failing, check the backend worker logs.
            </p>
          </CardContent>
        </Card>
      )}

      {processing && tender.status !== "qualified" && <ProcessingTracker tender={tender} />}

      {analysisDone && <QualificationSummary tenderId={id} />}

      {tender.raw_status === "generation_failed" && (
        <div className="p-4 bg-[#FFF4E5] text-[#B45309] rounded-xl text-sm">
          The last draft could not be generated. Try again from the Response tab.
        </div>
      )}

      <Card>
        <CardContent>
          <h2 className="font-headline text-lg font-bold text-[#131B2E] mb-4">Key facts</h2>
          {!metadata ? (
            <p className="text-sm text-[#434655]">
              {processing ? "Key facts appear here once the document has been read." : "No key facts could be extracted from this document."}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
              {FACTS.map(({ key, evidenceKey, label }) => {
                const value = metadata[key];
                const evidence = metadata.evidence?.[evidenceKey];
                return (
                  <div key={key}>
                    <p className="text-[10px] uppercase tracking-wider font-bold text-[#737686] mb-1">{label}</p>
                    <p className={`text-sm ${value ? "font-semibold text-[#131B2E]" : "text-[#737686] italic"}`}>
                      {value ?? "Not found in the document"}
                    </p>
                    {value && evidence && (
                      <p className="text-xs text-[#737686] mt-1 line-clamp-2" title={evidence}>
                        Source: “{evidence}”
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
