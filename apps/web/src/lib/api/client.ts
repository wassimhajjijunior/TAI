import { getApiBaseUrl } from "@/lib/utils";
import { supabaseClient } from "@/lib/supabase/client";

/** The signed-in user's Supabase access token; the API resolves the tenant from it. */
export async function getAccessToken(): Promise<string | null> {
  const { data } = await supabaseClient.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function authHeaders(extra: Record<string, string> = {}): Promise<Record<string, string>> {
  const token = await getAccessToken();
  return token ? { ...extra, Authorization: `Bearer ${token}` } : extra;
}

/** Session expired or revoked: send the user back to log in, then return them here. */
export function redirectToLogin(): void {
  if (typeof window === 'undefined' || window.location.pathname.startsWith('/login')) return;
  const next = encodeURIComponent(window.location.pathname + window.location.search);
  window.location.assign(`/login?next=${next}&reason=expired`);
}

interface FetchOptions extends RequestInit {
  params?: Record<string, string | number | undefined>;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (response.status === 401) {
    redirectToLogin();
  }
  if (!response.ok) {
    const body: { detail?: unknown } = await response.json().catch(() => ({}));
    const detail = body.detail;
    let message = `HTTP ${response.status}: ${response.statusText}`;
    if (typeof detail === 'string') {
      message = detail;
    } else if (Array.isArray(detail)) {
      // FastAPI validation errors: [{ loc, msg, ... }]
      message = detail.map((item) => (item && typeof item === 'object' && 'msg' in item ? String(item.msg) : String(item))).join('; ');
    } else if (detail && typeof detail === 'object' && 'message' in detail) {
      // API domain errors: { message, code, field }
      message = String(detail.message);
    }
    throw new Error(message);
  }
  return response.json();
}

async function send(input: string, init: RequestInit): Promise<Response> {
  const headers = await authHeaders((init.headers as Record<string, string> | undefined) ?? {});
  try {
    return await fetch(input, { ...init, headers });
  } catch {
    throw new Error('Cannot reach the API. Is the backend running?');
  }
}

function buildUrl(path: string, params?: Record<string, string | number | undefined>): string {
  const url = new URL(`${getApiBaseUrl()}${path}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        url.searchParams.append(key, String(value));
      }
    });
  }
  return url.toString();
}

export const api = {
  async get<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
    const response = await send(buildUrl(path, params), {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
    });
    return handleResponse<T>(response);
  },

  async post<T>(path: string, body?: unknown): Promise<T> {
    const response = await send(buildUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    return handleResponse<T>(response);
  },

  async put<T>(path: string, body: unknown): Promise<T> {
    const response = await send(buildUrl(path), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return handleResponse<T>(response);
  },

  async delete<T>(path: string): Promise<T> {
    const response = await send(buildUrl(path), {
      method: 'DELETE',
    });
    return handleResponse<T>(response);
  },

  async upload<T>(path: string, formData: FormData): Promise<T> {
    const response = await send(buildUrl(path), {
      method: 'POST',
      body: formData,
    });
    return handleResponse<T>(response);
  },
};

export * from './tenders';
export * from './compliance';
export * from './rag';
export * from './responses';
export * from './exports';
export * from './company';
export * from './system';
