import { api } from './client';
import { toDraftResponse } from './normalize';
import type { DraftResponse } from '@/types';

export async function getDraftResponses(tenderId: string): Promise<DraftResponse[]> {
  const response = await api.get<{ responses?: unknown[] }>(`/documents/${tenderId}/responses`);
  return (response.responses ?? []).map(toDraftResponse);
}

export async function getDraftResponse(tenderId: string, responseId: string): Promise<DraftResponse> {
  return toDraftResponse(await api.get<unknown>(`/documents/${tenderId}/responses/${responseId}`));
}

/** Generates a new draft with the LLM. Can take up to a minute. */
export async function generateDraftResponse(tenderId: string, query?: string): Promise<DraftResponse> {
  const body = query ? { query } : {};
  return toDraftResponse(await api.post<unknown>(`/documents/${tenderId}/responses/generate`, body));
}

export async function updateDraftResponse(
  tenderId: string,
  responseId: string,
  content: string
): Promise<DraftResponse> {
  return toDraftResponse(
    await api.put<unknown>(`/documents/${tenderId}/responses/${responseId}`, { content })
  );
}

export async function deleteDraftResponse(tenderId: string, responseId: string): Promise<void> {
  await api.delete(`/documents/${tenderId}/responses/${responseId}`);
}
