import { api, authHeaders, redirectToLogin } from './client';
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

/** Downloads an export with the user's token (a plain link cannot send it) and saves it. */
export async function downloadExport(exportId: string, fallbackName = 'tender-response.docx'): Promise<void> {
  const response = await fetch(`${getApiBaseUrl()}/exports/${exportId}/download`, {
    headers: await authHeaders(),
  });
  if (response.status === 401) {
    redirectToLogin();
  }
  if (!response.ok) {
    throw new Error(`Download failed (HTTP ${response.status})`);
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  const filename = match ? decodeURIComponent(match[1]) : fallbackName;
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
