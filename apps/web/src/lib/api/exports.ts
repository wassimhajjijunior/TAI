import { api } from './client';
import { getApiBaseUrl } from '@/lib/utils';
import { toExport } from './normalize';
import type { Export } from '@/types';

export async function getExports(tenderId: string): Promise<Export[]> {
  const response = await api.get<{ items?: unknown[] }>(`/documents/${tenderId}/exports`);
  return (response.items ?? []).map(toExport);
}

/** Exports a draft response to DOCX. Without responseId, the latest draft is used. */
export async function createExport(tenderId: string, responseId?: string): Promise<Export> {
  return toExport(
    await api.post<unknown>(`/documents/${tenderId}/export`, { format: 'docx', response_id: responseId })
  );
}

export function getExportDownloadUrl(exportId: string): string {
  return `${getApiBaseUrl()}/exports/${exportId}/download`;
}
