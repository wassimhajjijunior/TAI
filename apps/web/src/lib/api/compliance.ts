import { api } from './client';
import { toComplianceScore, toRequirement } from './normalize';
import type { ComplianceRequirement, ComplianceScore } from '@/types';

export interface ComplianceReport {
  requirements: ComplianceRequirement[];
  recommendation: string | null;
  /** Raw report from the compliance engine (entities, warnings, ...). */
  report: Record<string, unknown> | null;
}

export async function getComplianceRequirements(tenderId: string): Promise<ComplianceRequirement[]> {
  return (await getComplianceReport(tenderId)).requirements;
}

export async function getComplianceReport(tenderId: string): Promise<ComplianceReport> {
  const response = await api.get<{
    requirements?: unknown[];
    recommendation?: string | null;
    report?: Record<string, unknown> | null;
  }>(`/documents/${tenderId}/compliance`);
  return {
    requirements: (response.requirements ?? []).map((item) => toRequirement(item, tenderId)),
    recommendation: response.recommendation ?? null,
    report: response.report ?? null,
  };
}

export async function getComplianceScore(tenderId: string): Promise<ComplianceScore> {
  return toComplianceScore(await api.get<unknown>(`/documents/${tenderId}/compliance/score`));
}

export async function updateRequirementStatus(
  tenderId: string,
  requirementId: string,
  status: 'met' | 'unmet' | 'review',
  evidence?: string
): Promise<ComplianceRequirement> {
  const updated = await api.put<unknown>(`/documents/${tenderId}/compliance/${requirementId}`, {
    status,
    evidence,
  });
  return toRequirement(updated, tenderId);
}

/** Re-evaluates the tender against the current company profile; returns the new score. */
export async function runQualificationCheck(tenderId: string): Promise<ComplianceScore> {
  return toComplianceScore(await api.post<unknown>(`/documents/${tenderId}/compliance/check`));
}
