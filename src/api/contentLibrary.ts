import type { DataResponse } from "@/api/data";

export interface ContentLibraryItem {
  id?: string | number;
  name: string;
  filepath: string;
  created_at?: string;
  updated_at?: string;
  duration?: number;
  filesize?: number;
}

export interface PaginatedContentLibraryResponse {
  data: ContentLibraryItem[];
  prev?: string | null;
  next?: string | null;
  total?: string | null;
}

// GET /api/content-library?search=...&order=...&method=...&cursor=...&dir=... -> list of items with pagination
export async function getContentLibrary(search?: string, order?: string, method?: string, cursor?: string, dir?: 'next' | 'prev'): Promise<DataResponse<PaginatedContentLibraryResponse>> {
  const origin = (typeof window !== 'undefined' && window.location?.origin) ? window.location.origin : 'http://localhost';
  const url = new URL('/api/content-library', origin);
  if (search && search.trim().length > 0) {
    url.searchParams.set('search', search.trim());
  }
  if (order && order.trim().length > 0) {
    url.searchParams.set('order', order.trim());
  }
  if (method && method.trim().length > 0) {
    url.searchParams.set('method', method.trim());
  }
  if (dir && cursor) {
    url.searchParams.set('dir', dir);
    url.searchParams.set('cursor', cursor);
  }
  const endpoint = url.toString();
  try {
    const res = await fetch(endpoint, {
      method: "GET",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
    if (!res.ok) {
      return { ok: false };
    }
    let data: any = null;
    try { data = await res.json(); } catch (_e) {}
    // Normalize into PaginatedContentLibraryResponse
    const payload: PaginatedContentLibraryResponse = {
      data: Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []),
      prev: typeof data?.prev === 'string' && data.prev.trim().length > 0 ? data.prev : null,
      next: typeof data?.next === 'string' && data.next.trim().length > 0 ? data.next : null,
      total: typeof data?.total === 'string' ? data.total : null,
    };
    return { ok: true, data: payload };
  } catch (_e) {
    return { ok: false };
  }
}

// POST /api/signed-url/video-downloads { filepath } -> { signedURL }
export async function getSignedVideoDownload(filepath: string): Promise<DataResponse<{ signedURL: string }>> {
  try {
    const csrfMatch = typeof document !== 'undefined'
      ? document.cookie.match(/(?:^|; )csrf=([^;]*)/)
      : null;
    const csrf = csrfMatch ? decodeURIComponent(csrfMatch[1]) : null;

    const res = await fetch('/api/signed-url/video-downloads', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      body: JSON.stringify({ filepath }),
    });
    if (!res.ok) {
      console.warn(`[getSignedVideoDownload] Failed for filepath: ${filepath}, status: ${res.status}`);
      return { ok: false };
    }
    let data: any = null; try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (_e) {
    console.error('[getSignedVideoDownload] Error:', _e);
    return { ok: false };
  }
}

// DELETE /api/content-library/{id}
export async function deleteContentLibraryItem(id: string | number): Promise<DataResponse> {
  const endpoint = `/api/content-library/${encodeURIComponent(String(id))}`;
  try {
    const csrfMatch = typeof document !== 'undefined'
      ? document.cookie.match(/(?:^|; )csrf=([^;]*)/)
      : null;
    const csrf = csrfMatch ? decodeURIComponent(csrfMatch[1]) : null;
    const res = await fetch(endpoint, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
    });
    if (!res.ok) return { ok: false };
    let data: any = null; try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// PATCH /api/content-library/{id} { name }
export async function updateContentLibraryItemName(
  id: string | number,
  name: string
): Promise<DataResponse<ContentLibraryItem>> {
  const endpoint = `/api/content-library/${encodeURIComponent(String(id))}`;
  try {
    const csrfMatch = typeof document !== 'undefined'
      ? document.cookie.match(/(?:^|; )csrf=([^;]*)/)
      : null;
    const csrf = csrfMatch ? decodeURIComponent(csrfMatch[1]) : null;
    const res = await fetch(endpoint, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      body: JSON.stringify({ name }),
    });
    if (!res.ok) return { ok: false };
    let data: any = null; try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}
