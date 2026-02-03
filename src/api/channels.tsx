import type { DataResponse } from '@/api/data';
import { getCookie } from '@/api/data';

export interface ChannelItem {
  id: string;
  title: string;
  network?: string | null;
  image_url?: string | null;
  organization?: string | { id?: string; name?: string } | null;
  organization_id?: string | null;
  organization_name?: string | null;
}

export interface ChannelsResponse {
  data: ChannelItem[];
  prev?: string | null;
  next?: string | null;
  total?: string | null;
}

// Fetch channels list from backend with optional cursor pagination and filters
export async function getChannels(dir?: 'prev' | 'next', cursor?: string, search?: string, org?: string): Promise<DataResponse<ChannelsResponse>> {
  const url = new URL('/api/admin/channels', typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  const trimmed = (search || '').trim();
  if (trimmed.length > 0) url.searchParams.set('search', trimmed);
  if (dir && cursor) {
    url.searchParams.set('dir', dir);
    url.searchParams.set('cursor', cursor);
  }
  if (org && org.length > 0) url.searchParams.set('org', org);
  const endpoint = url.toString();
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
      return { ok: false };
    }
    let raw: any = null;
    try { raw = await res.json(); } catch (_e) {}
    // Normalize into ChannelsResponse
    const payload: ChannelsResponse = {
      data: Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []),
      prev: typeof raw?.prev === 'string' && raw.prev.trim().length > 0 ? raw.prev : null,
      next: typeof raw?.next === 'string' && raw.next.trim().length > 0 ? raw.next : null,
      total: typeof raw?.total === 'string' ? raw.total : null,
    };
    return { ok: true, data: payload };
  } catch (_e) {
    return { ok: false };
  }
}

// Fetch logged-in user's accessible channels (non-admin scope)
// GET /api/channels?search=...
export async function getUserChannels(search?: string): Promise<DataResponse<ChannelItem[]>> {
  const url = new URL('/api/channels', typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  const trimmed = (search || '').trim();
  if (trimmed.length > 0) url.searchParams.set('search', trimmed);
  const endpoint = url.toString();
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
      return { ok: false };
    }
    let raw: any = null;
    try { raw = await res.json(); } catch (_e) {}
    const arr: ChannelItem[] = Array.isArray(raw) ? raw : (Array.isArray(raw?.data) ? raw.data : []);
    return { ok: true, data: arr };
  } catch (_e) {
    return { ok: false };
  }
}

// Download channels CSV with optional filters (mirrors Organizations/MatterAssets behavior)
export async function downloadChannels(search?: string, org?: string): Promise<{ ok: boolean; error?: string }> {
  const url = new URL('/api/admin/download/channels', typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  const trimmed = (search || '').trim();
  if (trimmed.length > 0) url.searchParams.set('search', trimmed);
  if (org && org.length > 0) url.searchParams.set('org', org);
  const endpoint = url.toString();
  try {
    const res = await fetch(endpoint, { method: 'GET', credentials: 'include' });
    if (!res.ok) {
      return { ok: false, error: `Failed with status ${res.status}` };
    }

    // Try to infer filename from Content-Disposition; default to channels.csv
    const contentType = res.headers.get('content-type') || 'text/csv';
    const disposition = res.headers.get('content-disposition');
    let filename = 'channels.csv';
    if (disposition) {
      const match = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
      const found = match?.[1] || match?.[2];
      if (found) {
        try { filename = decodeURIComponent(found); } catch { filename = found; }
      }
    }

    const blob = new Blob([await res.text()], { type: contentType });
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
      return { ok: true };
    }
    return { ok: false, error: 'Not a browser environment' };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Unexpected error' };
  }
}

// Edit a channel by id: currently supports updating organization assignment
export async function editChannel(channelId: string, updates: { organization: string }): Promise<DataResponse<ChannelItem>> {
  const endpoint = '/api/admin/channels/' + encodeURIComponent(channelId);
  const csrf = getCookie('csrf');
  try {
    const res = await fetch(endpoint, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {})
      },
      body: JSON.stringify(updates)
    });
    if (!res.ok) {
      return { ok: false };
    }
    let data: any = null;
    try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// Fetch a single channel by ID (admin)
export async function getChannel(channelId: string): Promise<DataResponse<ChannelItem>> {
  const endpoint = '/api/admin/channels/' + encodeURIComponent(channelId);
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
      return { ok: false };
    }
    let data: any = null;
    try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

