import { api, getAccessToken, redirectToLogin } from './client';
import { getApiBaseUrl } from '@/lib/utils';
import { toTender } from './normalize';
import type { Tender, PaginatedResponse } from '@/types';

export async function getTenders(): Promise<PaginatedResponse<Tender>> {
  const response = await api.get<{ items: unknown[] }>('/documents');
  const items = (response.items ?? []).map(toTender);
  items.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return { items, total: items.length };
}

export async function getTender(id: string): Promise<Tender> {
  const response = await api.get<{ document: unknown }>(`/documents/${id}`);
  return toTender(response.document);
}

/** Uploads a tender file, reporting real upload progress (0-100). */
export async function uploadTender(file: File, onProgress?: (percent: number) => void): Promise<Tender> {
  const token = await getAccessToken();
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${getApiBaseUrl()}/documents`);
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      let body: { document?: unknown; detail?: unknown } = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // non-JSON error page
      }
      if (xhr.status === 401) {
        redirectToLogin();
      }
      if (xhr.status >= 200 && xhr.status < 300 && body.document) {
        resolve(toTender(body.document));
      } else {
        const detail = typeof body.detail === 'string' ? body.detail : `Upload failed (HTTP ${xhr.status})`;
        reject(new Error(detail));
      }
    };
    xhr.onerror = () => reject(new Error('Cannot reach the API. Is the backend running?'));
    xhr.send(formData);
  });
}

export async function deleteTender(id: string): Promise<void> {
  await api.delete(`/documents/${id}`);
}
