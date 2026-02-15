import type { DataResponse } from '@/api/data';
import { getCookie } from '@/api/data';

export interface VideoReleasePayload {
  video_file: string | number | null;
  delivery_type: string | null;
  delivery_method: string | null;
  channel: string | null;
  organization: string | null;
  video_title?: string;
  description?: string;
  visibility?: string;
  keywords?: string[];
  contains_ai_content?: boolean;
  match_policy?: string;
  custom_id?: string;
  territories?: string[];
  schedule_time?: string;
  song_title?: string;
  artist?: string[];
  featured_artist?: string[];
  genre?: string;
  subgenre?: string;
  copyright_year?: string;
  copyright_text?: string;
  release_date?: string;
  label?: string;
  composers?: string[];
  producers?: string[];
  directors?: string[];
  explicit?: string;
  audio_isrc?: string;
  video_isrc?: string;
  upc?: string;
  thumbnail?: string;
  asset_labels?: string[];
  made_for_kids?: boolean;
  episode_number?: string | number;
  season_number?: string | number;
  show_title?: string;
}

export interface VideoRelease {
  id: string | number;
  latest_delivery_id?: string | number;
  created_at: string;
  delivery_created_at?: string;
  status_text: string;
  delivery_status_text?: string;
  delivery_type: string;
  delivery_delivery_type?: string;
  error_text?: string;
  delivery_error_text?: string;
  updated_at: string;
  custom_id?: string;
  delivery_method: string;
  song_title: string;
  artist: string[];
  featured_artist: string[];
  audio_isrc: string;
  video_isrc: string;
  upc: string;
  video_title: string;
  channel: string;
  video_file: string | number;
  organization: string;
  thumbnail?: string;
  video_id?: string;
  asset_id?: string;
  file?: {
    filesize?: number;
  };
  // Additional editable fields from VideoReleasePayload
  description?: string;
  visibility?: string;
  keywords?: string[];
  contains_ai_content?: boolean;
  match_policy?: string;
  territories?: string[];
  schedule_time?: string;
  genre?: string;
  subgenre?: string;
  copyright_year?: string;
  copyright_text?: string;
  release_date?: string;
  label?: string;
  composers?: string[];
  producers?: string[];
  directors?: string[];
  explicit?: string;
  asset_labels?: string[];
  made_for_kids?: boolean;
}

export interface PaginatedVideoReleasesResponse {
  data: VideoRelease[];
  prev: string;
  next: string;
  total: string;
}

// GET /api/video-releases
export async function getVideoReleases(search?: string, cursor?: string, dir?: 'next' | 'prev'): Promise<DataResponse<PaginatedVideoReleasesResponse>> {
  try {
    const url = new URL('/api/video-releases', window.location.origin);
    if (search && search.trim()) {
      url.searchParams.set('search', search.trim());
    }
    if (cursor) {
      url.searchParams.set('cursor', cursor);
    }
    if (dir) {
      url.searchParams.set('dir', dir);
    }
    
    const res = await fetch(url.toString(), {
      method: 'GET',
      credentials: 'include',
    });

    if (!res.ok) {
      return { ok: false };
    }

    let paginatedResponse: PaginatedVideoReleasesResponse | null = null;
    try {
      paginatedResponse = await res.json();
    } catch (_e) {
      return { ok: false };
    }

    if (!paginatedResponse) {
      return { ok: false };
    }

    return { ok: true, data: paginatedResponse };
  } catch (_e) {
    return { ok: false };
  }
}

// GET /api/video-releases/{id}
export async function getVideoRelease(id: string | number): Promise<DataResponse<VideoRelease>> {
  try {
    const res = await fetch(`/api/video-releases/${id}`, {
      method: 'GET',
      credentials: 'include',
    });

    if (!res.ok) {
      return { ok: false };
    }

    let release: VideoRelease | null = null;
    try {
      release = await res.json();
    } catch (_e) {
      return { ok: false };
    }

    if (!release) {
      return { ok: false };
    }

    return { ok: true, data: release };
  } catch (_e) {
    return { ok: false };
  }
}

// GET /api/admin/video-releases (Admin endpoint)
export async function getAdminVideoReleases(search?: string, cursor?: string, dir?: 'next' | 'prev'): Promise<DataResponse<PaginatedVideoReleasesResponse>> {
  try {
    const url = new URL('/api/admin/video-releases', window.location.origin);
    if (search && search.trim()) {
      url.searchParams.set('search', search.trim());
    }
    if (cursor) {
      url.searchParams.set('cursor', cursor);
    }
    if (dir) {
      url.searchParams.set('dir', dir);
    }
    
    const res = await fetch(url.toString(), {
      method: 'GET',
      credentials: 'include',
    });

    if (!res.ok) {
      return { ok: false };
    }

    let paginatedResponse: PaginatedVideoReleasesResponse | null = null;
    try {
      paginatedResponse = await res.json();
    } catch (_e) {
      return { ok: false };
    }

    if (!paginatedResponse) {
      return { ok: false };
    }

    return { ok: true, data: paginatedResponse };
  } catch (_e) {
    return { ok: false };
  }
}

// POST /api/video-releases
export async function createVideoRelease(payload: VideoReleasePayload): Promise<DataResponse> {
  try {
    const csrf = getCookie('csrf');

    const res = await fetch('/api/video-releases', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return { ok: false };
    }

    let data: any = null;
    try {
      data = await res.json();
    } catch (_e) {}

    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// PATCH /api/video-releases/{id}
export async function updateVideoRelease(id: string | number, payload: VideoReleasePayload): Promise<DataResponse> {
  try {
    const csrf = getCookie('csrf');

    const res = await fetch(`/api/video-releases/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return { ok: false };
    }

    let data: any = null;
    try {
      data = await res.json();
    } catch (_e) {}

    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// POST /api/video-releases/takedown/{id}
export async function takedownVideoRelease(id: string | number): Promise<DataResponse> {
  try {
    const csrf = getCookie('csrf');

    const res = await fetch(`/api/video-releases/takedown/${id}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
    });

    if (!res.ok) {
      return { ok: false };
    }

    let data: any = null;
    try {
      data = await res.json();
    } catch (_e) {}

    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// POST /api/video-releases/resend-delivery/{id}
export async function resendDeliveryVideoRelease(id: string | number): Promise<DataResponse> {
  try {
    const csrf = getCookie('csrf');

    const res = await fetch(`/api/video-releases/resend-delivery/${id}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
    });

    if (!res.ok) {
      return { ok: false };
    }

    let data: any = null;
    try {
      data = await res.json();
    } catch (_e) {}

    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// Download video releases as a file (e.g., CSV). Triggers a browser download.
export async function downloadVideoReleases(
  search?: string
): Promise<{ ok: boolean; error?: string }> {
  const url = new URL("/api/download/video-releases", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  if (search && search.trim().length > 0) url.searchParams.set('search', search.trim());
  const endpoint = url.toString();
  try {
    // Hidden iframe approach to trigger download without leaving page
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      return await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        iframe.width = '0';
        iframe.height = '0';

        let settled = false;
        let fallbackTimer: number | null = null;
        let cleanupTimer: number | null = null;
        const clearTimers = () => {
          if (fallbackTimer != null) { try { window.clearTimeout(fallbackTimer); } catch {} fallbackTimer = null; }
          if (cleanupTimer != null) { try { window.clearTimeout(cleanupTimer); } catch {} cleanupTimer = null; }
        };
        const settleOnce = () => {
          if (settled) return;
          settled = true;
          clearTimers();
          resolve({ ok: true });
        };

        const onLoad = () => settleOnce();
        const onError = () => settleOnce();
        iframe.addEventListener('load', onLoad, { once: true } as any);
        iframe.addEventListener('error', onError, { once: true } as any);

        const fallbackMs = 2500;
        fallbackTimer = window.setTimeout(settleOnce, fallbackMs) as unknown as number;

        const cleanupMs = 60_000;
        cleanupTimer = window.setTimeout(() => {
          try { document.body.removeChild(iframe); } catch { /* ignore */ }
        }, cleanupMs) as unknown as number;

        iframe.src = endpoint;
        document.body.appendChild(iframe);
      });
    }
    return { ok: false, error: 'Not in browser environment' };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Download failed' };
  }
}

// Download admin video releases as a file (e.g., CSV). Triggers a browser download.
export async function downloadAdminVideoReleases(
  search?: string
): Promise<{ ok: boolean; error?: string }> {
  const url = new URL("/api/admin/download/video-releases", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  if (search && search.trim().length > 0) url.searchParams.set('search', search.trim());
  const endpoint = url.toString();
  try {
    // Hidden iframe approach to trigger download without leaving page
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      return await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        const iframe = document.createElement('iframe');
        iframe.style.display = 'none';
        iframe.width = '0';
        iframe.height = '0';

        let settled = false;
        let fallbackTimer: number | null = null;
        let cleanupTimer: number | null = null;
        const clearTimers = () => {
          if (fallbackTimer != null) { try { window.clearTimeout(fallbackTimer); } catch {} fallbackTimer = null; }
          if (cleanupTimer != null) { try { window.clearTimeout(cleanupTimer); } catch {} cleanupTimer = null; }
        };
        const settleOnce = () => {
          if (settled) return;
          settled = true;
          clearTimers();
          resolve({ ok: true });
        };

        const onLoad = () => settleOnce();
        const onError = () => settleOnce();
        iframe.addEventListener('load', onLoad, { once: true } as any);
        iframe.addEventListener('error', onError, { once: true } as any);

        const fallbackMs = 2500;
        fallbackTimer = window.setTimeout(settleOnce, fallbackMs) as unknown as number;

        const cleanupMs = 60_000;
        cleanupTimer = window.setTimeout(() => {
          try { document.body.removeChild(iframe); } catch { /* ignore */ }
        }, cleanupMs) as unknown as number;

        iframe.src = endpoint;
        document.body.appendChild(iframe);
      });
    }
    return { ok: false, error: 'Not in browser environment' };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Download failed' };
  }
}
