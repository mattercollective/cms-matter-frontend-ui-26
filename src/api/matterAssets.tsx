import { apiBaseUrl, getCookie } from "@/api/data";
import type { DataResponse } from "@/api/data";

// Asset result shape mirrors the sample in pages/YouTubeAssets.tsx
export interface MatterAssetOrg {
  id: string;
  name: string;
}

export interface MatterAssetItem {
  asset_id: string;
  asset_type: string; // e.g., "SOUND_RECORDING"
  custom_id: string;
  display_isrc: string;
  artist: string;
  asset_title: string;
  album: string;
  label: string;
  constituent_asset_id: string; // sometimes blank or space-separated ids
  embedded_asset_id: string;
  asset_label: string; // pipe-delimited tag string
  org: MatterAssetOrg;
}

export interface MatterAssetsResponse {
  data: MatterAssetItem[];
  prev: string;
  next: string;
  total: string; // e.g., "0-100/376926"
}

// Fetch Matter Assets list from backend. Returns DataResponse with MatterAssetsResponse.
export async function getMatterAssets(
  dir?: string,
  cursor?: string,
  search?: string,
  org?: string
): Promise<DataResponse<MatterAssetsResponse>> {
  const base = apiBaseUrl + "/matter-assets";
  const url = new URL(base);
  if (dir && dir.length > 0) url.searchParams.set('dir', dir);
  if (cursor && cursor.length > 0) url.searchParams.set('cursor', cursor);
  if (search && search.trim().length > 0) url.searchParams.set('search', search.trim());
  if (org && org.length > 0) url.searchParams.set('org', org);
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
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// Update payload: { "organization": string }
export interface EditMatterAssetPayload {
  organization: string;
}

// Edit a single Matter Asset by id. Sends a PATCH to /matter-assets/{id}
export async function editMatterAsset(
  id: string,
  payload: EditMatterAssetPayload
): Promise<DataResponse<MatterAssetItem>> {
  const endpoint = apiBaseUrl + "/matter-assets/" + encodeURIComponent(id);
  const csrf = getCookie('csrf');
  try {
    const res = await fetch(endpoint, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {})
      },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      return { ok: false };
    }
    let data: any = null; try { data = await res.json(); } catch(_e) {}
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// Download Matter Assets as a file (e.g., CSV). Triggers a browser download.
// Optionally accepts the same filter params as list endpoint.
export async function downloadMatterAssets(
  search?: string,
  org?: string
): Promise<{ ok: boolean; error?: string }> {
  const baseEndpoint = apiBaseUrl + "/download/matter-assets";
  const url = new URL(baseEndpoint);
  if (search && search.trim().length > 0) url.searchParams.set('search', search.trim());
  if (org && org.length > 0) url.searchParams.set('org', org);
  const endpoint = url.toString();
  try {
    const res = await fetch(endpoint, { method: 'GET', credentials: 'include' });
    if (!res.ok) {
      return { ok: false, error: `Failed with status ${res.status}` };
    }
    const contentType = res.headers.get('content-type') || 'text/csv';
    const disposition = res.headers.get('content-disposition');
    let filename = 'matter-assets.csv';
    if (disposition) {
      const match = /filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition);
      const found = match?.[1] || match?.[2];
      if (found) {
        try { filename = decodeURIComponent(found); } catch { filename = found; }
      }
    }
    const text = await res.text();
    const blob = new Blob([text], { type: contentType });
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

// Request a signed URL for bulk Matter Assets update uploads
export async function getSignedUrlForBulkMatterAssetsUpdate(): Promise<DataResponse<any>> {
  const endpoint = apiBaseUrl + '/signed-url/matter-assets';
  const csrf = getCookie('csrf');
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {})
      },
      // No body required for this request per current contract
    });
    if (!res.ok) {
      return { ok: false };
    }
    let data: any = null; try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}
