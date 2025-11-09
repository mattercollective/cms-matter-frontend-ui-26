import type { DataResponse } from "@/api/data";

export interface ContentLibraryItem {
  id?: string | number;
  name: string;
  filepath: string;
  created_at?: string;
  updated_at?: string;
  duration?: number;
}

// GET /api/content-library?search=...&order=...&method=... -> list of items
export async function getContentLibrary(search?: string, order?: string, method?: string): Promise<DataResponse<ContentLibraryItem[]>> {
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
    // Normalize to array if backend wraps result
    const items: ContentLibraryItem[] = Array.isArray(data)
      ? data
      : (Array.isArray(data?.data) ? data.data : []);
    return { ok: true, data: items };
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
    if (!res.ok) return { ok: false };
    let data: any = null; try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (_e) {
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
