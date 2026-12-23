/**
 * Converts backend records into the UI's types.
 * The backend uses pipeline-level statuses ("ocr_processing", "nlp_completed", ...);
 * the UI shows the user-facing stages below.
 */
import type {
  ComplianceRequirement,
  ComplianceScore,
  DraftResponse,
  Export,
  ServiceStatus,
  SystemHealth,
  Tender,
  TenderMetadata,
  TenderStatus,
} from "@/types";

/** User-facing stages, in pipeline order. */
export const TENDER_STAGES: TenderStatus[] = [
  "uploaded",
  "reading",
  "indexing",
  "qualifying",
  "qualified",
  "generating",
  "completed",
];

export const STAGE_DESCRIPTIONS: Record<string, string> = {
  uploaded: "File received",
  reading: "Reading the document (OCR)",
  indexing: "Extracting key facts and indexing for search",
  qualifying: "Checking eligibility against your company profile",
  qualified: "Qualification ready",
  generating: "Drafting a response",
  completed: "Draft response ready",
};

const STATUS_MAP: Record<string, TenderStatus> = {
  uploaded: "uploaded",
  ocr_processing: "reading",
  ocr_complete: "indexing",
  nlp_processing: "indexing",
  nlp_completed: "indexing",
  embedding_processing: "indexing",
  embedding_complete: "qualifying",
  compliance_processing: "qualifying",
  compliance_completed: "qualified",
  generation_ready: "qualified",
  // The draft failed, but the analysis itself is usable.
  generation_failed: "qualified",
  generating: "generating",
  generation_complete: "completed",
  export_complete: "completed",
};

export function mapStatus(raw: string | undefined | null): TenderStatus {
  if (!raw) return "uploaded";
  if (STATUS_MAP[raw]) return STATUS_MAP[raw];
  if (raw.endsWith("_failed")) return "failed";
  return "uploaded";
}

/** True while the backend is still working on the tender (worth polling). */
export function isProcessing(tender: Pick<Tender, "status" | "raw_status">): boolean {
  // "qualified" is a resting state: drafts are generated on demand from the Response tab.
  return !["qualified", "completed", "failed"].includes(tender.status);
}

export function stageProgress(status: TenderStatus): number {
  if (status === "failed") return 0;
  const index = TENDER_STAGES.indexOf(status);
  return Math.round(((index + 1) / TENDER_STAGES.length) * 100);
}

type Dict = Record<string, unknown>;

function asDict(value: unknown): Dict {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Dict) : {};
}

function str(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const text = String(value).trim();
  return text ? text : undefined;
}

function toMetadata(raw: unknown): TenderMetadata | undefined {
  const metadata = asDict(raw);
  const fields = ["deadline", "budget", "country", "category", "language"] as const;
  const values: Record<string, string | undefined> = {};
  const evidence: Record<string, string> = {};
  for (const field of fields) {
    const entry = asDict(metadata[field]);
    values[field] = str(entry.value);
    const evidenceText = str(entry.evidence_text);
    if (evidenceText) evidence[field] = evidenceText;
  }
  if (!Object.values(values).some(Boolean)) return undefined;
  return {
    submission_date: values.deadline,
    budget: values.budget,
    country: values.country,
    category: values.category,
    language: values.language,
    evidence,
  };
}

/** Stored names carry an upload id prefix ("<uuid>__name.pdf"); people only need the name. */
export function displayFilename(filename: string | undefined): string {
  if (!filename) return "Untitled document";
  return filename.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}__/i, "").replace(/_/g, " ");
}

export function toTender(dto: unknown): Tender {
  const d = asDict(dto);
  const rawStatus = str(d.status);
  const createdAt = str(d.created_at) ?? new Date().toISOString();
  return {
    id: String(d.id ?? ""),
    filename: displayFilename(str(d.filename)),
    status: mapStatus(rawStatus),
    raw_status: rawStatus,
    created_at: createdAt,
    updated_at: str(d.updated_at) ?? createdAt,
    file_size: typeof d.size_bytes === "number" ? d.size_bytes : undefined,
    chunk_count: typeof d.chunk_count === "number" ? d.chunk_count : undefined,
    metadata: toMetadata(d.metadata),
  };
}

export function toRequirement(dto: unknown, tenderId: string): ComplianceRequirement {
  const d = asDict(dto);
  const status = str(d.status);
  return {
    id: String(d.id ?? ""),
    tender_id: tenderId,
    clause: str(d.clause) ?? "",
    requirement: str(d.requirement) ?? "",
    category: str(d.category) ?? "other",
    mandatory: d.mandatory === true,
    status: status === "met" || status === "unmet" ? status : "review",
    evidence: str(d.evidence),
    created_at: str(d.created_at) ?? "",
  };
}

export function toComplianceScore(dto: unknown): ComplianceScore {
  const d = asDict(dto);
  const goNoGo = str(d.go_no_go);
  return {
    id: String(d.id ?? ""),
    eligibility_score: typeof d.eligibility_score === "number" ? d.eligibility_score : null,
    total_requirements: Number(d.total_requirements ?? 0),
    met_requirements: Number(d.met_requirements ?? 0),
    recommendation: str(d.recommendation) ?? null,
    go_no_go: goNoGo === "go" || goNoGo === "no-go" ? goNoGo : "review",
  };
}

export function toDraftResponse(dto: unknown): DraftResponse {
  const d = asDict(dto);
  const id = String(d.id ?? "");
  const createdAt = str(d.created_at) ?? new Date().toISOString();
  return {
    id,
    tender_id: String(d.document_id ?? d.tender_id ?? ""),
    filename: `Response_${id.slice(0, 8)}.docx`,
    content: String(d.content ?? ""),
    version: 1,
    created_at: createdAt,
    updated_at: str(d.updated_at) ?? createdAt,
  };
}

export function toExport(dto: unknown): Export {
  const d = asDict(dto);
  const status = str(d.status);
  return {
    id: String(d.id ?? ""),
    tender_id: String(d.tender_id ?? d.document_id ?? ""),
    type: "docx",
    status:
      status === "pending" || status === "processing" || status === "failed" ? status : "completed",
    filename: str(d.filename) ?? "response.docx",
    created_at: str(d.created_at) ?? "",
    download_url: str(d.download_url),
  };
}

function toServiceStatus(raw: unknown): ServiceStatus {
  const check = asDict(raw);
  const status = str(check.status);
  return {
    status: status === "connected" ? "up" : "down",
    error: status === "not_configured" ? "Not configured" : str(check.detail),
  };
}

export function toSystemHealth(dto: unknown): SystemHealth {
  const d = asDict(dto);
  const checks = asDict(d.checks);
  return {
    status: d.status === "ok" ? "healthy" : "degraded",
    services: {
      database: toServiceStatus(checks.supabase),
      rabbitmq: toServiceStatus(checks.rabbitmq),
      redis: toServiceStatus(checks.redis),
    },
    checked_at: new Date().toISOString(),
  };
}
