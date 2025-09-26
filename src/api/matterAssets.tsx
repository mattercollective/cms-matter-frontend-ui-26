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
    // To show progress in the browser's native Downloads UI, do NOT fetch.
    // Instead, trigger a normal navigation download so the browser manages it.
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      // Hidden iframe approach prevents leaving the page and works with cookies.
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.width = '0';
      iframe.height = '0';
      iframe.src = endpoint; // cookies are included automatically
      document.body.appendChild(iframe);
      // Cleanup after some time (download will continue even after removing iframe)
      setTimeout(() => {
        try { document.body.removeChild(iframe); } catch { /* ignore */ }
      }, 60_000);
      return { ok: true };
    }
    return { ok: false, error: 'Not a browser environment' };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Unexpected error' };
  }
}

// Request a signed URL for bulk Matter Assets update uploads
export async function getSignedUrlForBulkMatterAssetsUpdate(): Promise<DataResponse<{ signedURL: string }>> {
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

// Upload a file to a pre-signed URL with upload progress using XHR.
// Note: True multi-part chunked uploads to S3 require backend-issued multi-part
// signatures. Since our backend returns a single PUT signed URL, we perform a
// single-request upload and surface granular progress via XHR.
export function uploadToSignedUrlWithProgress(
  signedURL: string,
  file: File | Blob,
  opts?: {
    contentType?: string;
    signal?: AbortSignal;
    onProgress?: (info: {
      loaded: number; // bytes sent
      total: number;  // total bytes
      percent: number; // 0-100
      speedBps: number; // bytes/sec (smoothed)
      etaSeconds: number; // seconds remaining (est.)
    }) => void;
    onHeaders?: (status: number, headers: Record<string, string>) => void;
  }
): Promise<{ ok: boolean; status: number; statusText: string; headers: Record<string, string> }> {
  const contentType = opts?.contentType || 'application/octet-stream';
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let lastTime = Date.now();
    let lastLoaded = 0;
    // Exponential moving average for speed
    let emaSpeed = 0; // bytes/sec

    const onAbort = () => {
      try { xhr.abort(); } catch {}
    };
    if (opts?.signal) {
      if (opts.signal.aborted) {
        onAbort();
        return reject(new DOMException('Aborted', 'AbortError'));
      }
      const abortHandler = () => onAbort();
      opts.signal.addEventListener('abort', abortHandler, { once: true });
    }

    xhr.open('PUT', signedURL, true);
    xhr.setRequestHeader('Content-Type', contentType);

    xhr.upload.onprogress = (evt) => {
      if (!evt.lengthComputable) return;
      const now = Date.now();
      const dt = Math.max(1, now - lastTime) / 1000; // seconds
      const dBytes = evt.loaded - lastLoaded;
      const instSpeed = dBytes / dt; // bytes/sec
      // Smooth with EMA (alpha ~ 0.2)
      emaSpeed = emaSpeed === 0 ? instSpeed : (0.2 * instSpeed + 0.8 * emaSpeed);
      const remaining = Math.max(0, evt.total - evt.loaded);
      const eta = emaSpeed > 0 ? remaining / emaSpeed : Infinity;

      lastTime = now;
      lastLoaded = evt.loaded;

      opts?.onProgress?.({
        loaded: evt.loaded,
        total: evt.total,
        percent: Math.min(100, Math.max(0, (evt.loaded / evt.total) * 100)),
        speedBps: emaSpeed,
        etaSeconds: isFinite(eta) ? eta : 0,
      });
    };

    xhr.onreadystatechange = () => {
      if (xhr.readyState === XMLHttpRequest.HEADERS_RECEIVED) {
        if (opts?.onHeaders) {
          const raw = xhr.getAllResponseHeaders();
          const headers: Record<string, string> = {};
          raw.trim().split(/\r?\n/).forEach((line) => {
            const idx = line.indexOf(':');
            if (idx > -1) {
              const k = line.slice(0, idx).trim().toLowerCase();
              const v = line.slice(idx + 1).trim();
              headers[k] = v;
            }
          });
          opts.onHeaders(xhr.status, headers);
        }
      }
    };

    xhr.onload = () => {
      const headers: Record<string, string> = {};
      try {
        const raw = xhr.getAllResponseHeaders();
        raw.trim().split(/\r?\n/).forEach((line) => {
          const idx = line.indexOf(':');
          if (idx > -1) {
            const k = line.slice(0, idx).trim().toLowerCase();
            const v = line.slice(idx + 1).trim();
            headers[k] = v;
          }
        });
      } catch {}
      resolve({ ok: xhr.status >= 200 && xhr.status < 300, status: xhr.status, statusText: xhr.statusText, headers });
    };
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));

    try {
      xhr.send(file);
    } catch (e) {
      reject(e);
    }
  });
}
