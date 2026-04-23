import { getCookie } from "@/api/data";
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
  organization: string | null;
  organization_id: string | null;
  organization_name: string | null;
}

export interface EntertainmentAssetItem {
  asset_id: string;
  asset_type: string;
  custom_id: string;
  episode_title: string;
  constituent_asset_id: string;
  asset_label: string;
  organization: string | null;
  organization_id: string | null;
  organization_name: string | null;
}

export interface MatterAssetsResponse {
  data: MatterAssetItem[];
  prev: string;
  next: string;
  total: string; // e.g., "0-100/376926"
}

export interface EntertainmentAssetsResponse {
  data: EntertainmentAssetItem[];
  prev: string;
  next: string;
  total: string;
}

// Fetch Matter Assets list from backend. Returns DataResponse with MatterAssetsResponse.
export async function getMatterAssets(
  dir?: string,
  cursor?: string,
  search?: string,
  org?: string
): Promise<DataResponse<MatterAssetsResponse>> {
  const url = new URL("/api/admin/matter-assets", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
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

// Fetch Entertainment Assets list from backend.
export async function getEntertainmentAssets(
  dir?: string,
  cursor?: string,
  search?: string,
  org?: string
): Promise<DataResponse<EntertainmentAssetsResponse>> {
  const url = new URL("/api/admin/entertainment-assets", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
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
  const endpoint = "/api/admin/matter-assets/" + encodeURIComponent(id);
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
  const url = new URL("/api/admin/download/matter-assets", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  if (search && search.trim().length > 0) url.searchParams.set('search', search.trim());
  if (org && org.length > 0) url.searchParams.set('org', org);
  const endpoint = url.toString();
  try {
    // To show progress in the browser's native Downloads UI, do NOT fetch.
    // Instead, trigger a normal navigation download so the browser manages it.
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  return await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        // Hidden iframe approach prevents leaving the page and works with cookies.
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

        // If the server responds with a document (or even an error page),
        // load/error will fire. For attachment responses, some browsers will
        // still fire load after headers are processed; to be robust, we also
        // set a short fallback timeout so the UI doesn't get stuck.
  const onLoad = () => settleOnce();
  const onError = () => settleOnce();
        iframe.addEventListener('load', onLoad, { once: true } as any);
        iframe.addEventListener('error', onError, { once: true } as any);

        // Fallback: if no event fires (common with pure attachment), assume
        // the download started shortly after navigation.
  const fallbackMs = 2500; // adjust if needed
  fallbackTimer = window.setTimeout(settleOnce, fallbackMs) as unknown as number;

        // Cleanup the iframe later (download continues independently)
        const cleanupMs = 60_000;
        cleanupTimer = window.setTimeout(() => {
          try { document.body.removeChild(iframe); } catch { /* ignore */ }
        }, cleanupMs) as unknown as number;

        iframe.src = endpoint; // cookies are included automatically
        document.body.appendChild(iframe);
      });
    }
    return { ok: false, error: 'Not a browser environment' };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Unexpected error' };
  }
}

// Download Entertainment Assets as a file (e.g., CSV). Triggers a browser download.
// Optionally accepts the same filter params as list endpoint.
export async function downloadEntertainmentAssets(
  search?: string,
  org?: string
): Promise<{ ok: boolean; error?: string }> {
  const url = new URL("/api/admin/download/entertainment-assets", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  if (search && search.trim().length > 0) url.searchParams.set('search', search.trim());
  if (org && org.length > 0) url.searchParams.set('org', org);
  const endpoint = url.toString();
  try {
    // To show progress in the browser's native Downloads UI, do NOT fetch.
    // Instead, trigger a normal navigation download so the browser manages it.
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  return await new Promise<{ ok: boolean; error?: string }>((resolve) => {
        // Hidden iframe approach prevents leaving the page and works with cookies.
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

        // If the server responds with a document (or even an error page),
        // load/error will fire. For attachment responses, some browsers will
        // still fire load after headers are processed; to be robust, we also
        // set a short fallback timeout so the UI doesn't get stuck.
  const onLoad = () => settleOnce();
  const onError = () => settleOnce();
        iframe.addEventListener('load', onLoad, { once: true } as any);
        iframe.addEventListener('error', onError, { once: true } as any);

        // Fallback: if no event fires (common with pure attachment), assume
        // the download started shortly after navigation.
  const fallbackMs = 2500; // adjust if needed
  fallbackTimer = window.setTimeout(settleOnce, fallbackMs) as unknown as number;

        // Cleanup the iframe later (download continues independently)
        const cleanupMs = 60_000;
        cleanupTimer = window.setTimeout(() => {
          try { document.body.removeChild(iframe); } catch { /* ignore */ }
        }, cleanupMs) as unknown as number;

        iframe.src = endpoint; // cookies are included automatically
        document.body.appendChild(iframe);
      });
    }
    return { ok: false, error: 'Not a browser environment' };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Unexpected error' };
  }
}

// Request a signed URL for bulk Matter Assets update uploads
export async function getSignedUrlForBulkMatterAssetsUpdate(): Promise<DataResponse<{ uploadURL: string }>> {
  const endpoint = '/api/admin/signed-url/matter-assets';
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

// Fetch Affiliate Network (affiliate-assets) list from backend.
// Same response shape as getEntertainmentAssets.
export async function getAffiliateAssets(
  dir?: string,
  cursor?: string,
  search?: string,
  org?: string
): Promise<DataResponse<EntertainmentAssetsResponse>> {
  const url = new URL("/api/admin/affiliate-assets", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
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

// Download Affiliate Network assets as a CSV file.
export async function downloadAffiliateAssets(
  search?: string,
  org?: string
): Promise<{ ok: boolean; error?: string }> {
  const url = new URL("/api/admin/download/affiliate-assets", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  if (search && search.trim().length > 0) url.searchParams.set('search', search.trim());
  if (org && org.length > 0) url.searchParams.set('org', org);
  const endpoint = url.toString();
  try {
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
        fallbackTimer = window.setTimeout(settleOnce, 2500) as unknown as number;
        cleanupTimer = window.setTimeout(() => {
          try { document.body.removeChild(iframe); } catch { /* ignore */ }
        }, 60_000) as unknown as number;
        iframe.src = endpoint;
        document.body.appendChild(iframe);
      });
    }
    return { ok: false, error: 'Not a browser environment' };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Unexpected error' };
  }
}

// Fetch 2nd Music Network (matter2-assets) list from backend.
// Same response shape as getMatterAssets.
export async function getMatter2Assets(
  dir?: string,
  cursor?: string,
  search?: string,
  org?: string
): Promise<DataResponse<MatterAssetsResponse>> {
  const url = new URL("/api/admin/matter2-assets", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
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

// Edit a single 2nd Music Network asset by id.
export async function editMatter2Asset(
  id: string,
  payload: EditMatterAssetPayload
): Promise<DataResponse<MatterAssetItem>> {
  const endpoint = "/api/admin/matter2-assets/" + encodeURIComponent(id);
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

// Download 2nd Music Network assets as a CSV file.
export async function downloadMatter2Assets(
  search?: string,
  org?: string
): Promise<{ ok: boolean; error?: string }> {
  const url = new URL("/api/admin/download/matter2-assets", typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  if (search && search.trim().length > 0) url.searchParams.set('search', search.trim());
  if (org && org.length > 0) url.searchParams.set('org', org);
  const endpoint = url.toString();
  try {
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
        fallbackTimer = window.setTimeout(settleOnce, 2500) as unknown as number;
        cleanupTimer = window.setTimeout(() => {
          try { document.body.removeChild(iframe); } catch { /* ignore */ }
        }, 60_000) as unknown as number;
        iframe.src = endpoint;
        document.body.appendChild(iframe);
      });
    }
    return { ok: false, error: 'Not a browser environment' };
  } catch (e: any) {
    return { ok: false, error: e?.message || 'Unexpected error' };
  }
}

// Upload a file to a pre-signed URL with upload progress using XHR.
// Follows GCS resumable upload protocol: https://cloud.google.com/storage/docs/performing-resumable-uploads
// 1. POST to signedURL to initiate session and get session URI
// 2. PUT chunks to the session URI with progress tracking and retry logic
export async function uploadToSignedUrlWithProgress(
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
    chunkSize?: number;
    maxRetries?: number;
  }
): Promise<{ ok: boolean; status: number; statusText: string; headers: Record<string, string> }> {
  const contentType = opts?.contentType || 'application/octet-stream';
  const TOTAL_SIZE = file.size;
  const rawChunkSize = opts?.chunkSize || 10 * 1024 * 1024; // 10MB default
  const CHUNK_SIZE = Math.max(262144, Math.ceil(rawChunkSize / 262144) * 262144); // Must be multiple of 256KiB
  const MAX_RETRIES = opts?.maxRetries ?? 3;

  // Step 1: Initiate resumable session by POSTing to the signed URL
  const sessionURI = await new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    
    if (opts?.signal?.aborted) {
      return reject(new DOMException('Aborted', 'AbortError'));
    }
    
    const abortHandler = () => {
      try { xhr.abort(); } catch {}
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (opts?.signal) {
      opts.signal.addEventListener('abort', abortHandler, { once: true });
    }

    xhr.open('POST', signedURL, true);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.setRequestHeader('x-goog-resumable', 'start');
    xhr.timeout = 30000; // 30s for session initiation

    xhr.onload = () => {
      if (xhr.status === 200 || xhr.status === 201) {
        const location = xhr.getResponseHeader('Location');
        if (!location) {
          return reject(new Error('No Location header in resumable upload initiation response'));
        }
        resolve(location);
      } else {
        reject(new Error(`Failed to initiate resumable upload: ${xhr.status} ${xhr.statusText}`));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during upload initiation'));
    xhr.ontimeout = () => reject(new Error('Timeout during upload initiation'));
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));

    try {
      xhr.send();
    } catch (e) {
      reject(e);
    }
  });

  // Step 2: Upload chunks to the session URI with progress tracking
  let uploadedBytes = 0;
  let lastTime = Date.now();
  let lastLoaded = 0;
  let emaSpeed = 0;
  let lastProgressTime = 0;

  const reportProgress = (bytesUploaded: number) => {
    const now = Date.now();
    const dt = (now - lastTime) / 1000;
    
    if (dt >= 0.5 || bytesUploaded === TOTAL_SIZE) {
      const dBytes = bytesUploaded - lastLoaded;
      const currentSpeed = dt > 0 ? dBytes / dt : 0;
      emaSpeed = emaSpeed === 0 ? currentSpeed : (0.2 * currentSpeed + 0.8 * emaSpeed);
      lastTime = now;
      lastLoaded = bytesUploaded;
    }

    if (now - lastProgressTime >= 100 || bytesUploaded === TOTAL_SIZE) {
      lastProgressTime = now;
      const remaining = Math.max(0, TOTAL_SIZE - bytesUploaded);
      const eta = emaSpeed > 0 ? remaining / emaSpeed : 0;

      opts?.onProgress?.({
        loaded: bytesUploaded,
        total: TOTAL_SIZE,
        percent: TOTAL_SIZE > 0 ? Math.min(100, (bytesUploaded / TOTAL_SIZE) * 100) : 100,
        speedBps: emaSpeed,
        etaSeconds: isFinite(eta) ? eta : 0
      });
    }
  };

  const parseRangeHeader = (rangeHeader: string | null): number => {
    if (!rangeHeader) return 0;
    const match = rangeHeader.match(/bytes=0-(\d+)/);
    if (match && match[1]) {
      return parseInt(match[1], 10) + 1;
    }
    return 0;
  };

  const queryStatus = (): Promise<{ completed: boolean; uploadedBytes: number }> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', sessionURI, true);
      xhr.setRequestHeader('Content-Range', `bytes */${TOTAL_SIZE}`);
      
      xhr.onload = () => {
        if (xhr.status === 200 || xhr.status === 201) {
          resolve({ completed: true, uploadedBytes: TOTAL_SIZE });
        } else if (xhr.status === 308) {
          const range = xhr.getResponseHeader('Range');
          const nextByte = parseRangeHeader(range);
          resolve({ completed: false, uploadedBytes: nextByte });
        } else {
          reject(new Error(`Status query failed: ${xhr.status} ${xhr.statusText}`));
        }
      };
      
      xhr.onerror = () => reject(new Error('Network error during status query'));
      xhr.ontimeout = () => reject(new Error('Timeout during status query'));
      xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));
      
      if (opts?.signal) {
        const abortHandler = () => {
          xhr.abort();
          reject(new DOMException('Aborted', 'AbortError'));
        };
        opts.signal.addEventListener('abort', abortHandler, { once: true });
      }
      
      xhr.send();
    });
  };

  const uploadChunk = (start: number, end: number): Promise<{ completed: boolean; uploadedBytes: number; headers: Record<string, string> }> => {
    return new Promise((resolve, reject) => {
      const chunk = file.slice(start, end);
      const xhr = new XMLHttpRequest();
      
      xhr.open('PUT', sessionURI, true);
      xhr.setRequestHeader('Content-Range', `bytes ${start}-${end - 1}/${TOTAL_SIZE}`);
      xhr.timeout = 3600000; // 1 hour for chunk upload
      
      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          reportProgress(start + evt.loaded);
        }
      };

      xhr.onreadystatechange = () => {
        if (xhr.readyState === XMLHttpRequest.HEADERS_RECEIVED && opts?.onHeaders) {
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

        if (xhr.status === 200 || xhr.status === 201) {
          reportProgress(TOTAL_SIZE);
          resolve({ completed: true, uploadedBytes: TOTAL_SIZE, headers });
        } else if (xhr.status === 308) {
          const range = xhr.getResponseHeader('Range');
          const nextByte = parseRangeHeader(range);
          reportProgress(nextByte);
          resolve({ completed: false, uploadedBytes: nextByte, headers });
        } else if ((xhr.status >= 500 && xhr.status < 600) || xhr.status === 408 || xhr.status === 429) {
          reject(new Error(`Retryable error: ${xhr.status} ${xhr.statusText}`));
        } else {
          reject(new Error(`Upload failed: ${xhr.status} ${xhr.statusText}`));
        }
      };

      xhr.onerror = () => reject(new Error('Network error'));
      xhr.ontimeout = () => reject(new Error('Timeout'));
      xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));
      
      if (opts?.signal) {
        const abortHandler = () => {
          xhr.abort();
          reject(new DOMException('Aborted', 'AbortError'));
        };
        opts.signal.addEventListener('abort', abortHandler, { once: true });
      }

      xhr.send(chunk);
    });
  };

  // Main upload loop
  try {
    // Check if upload was already started (resuming)
    try {
      const status = await queryStatus();
      if (status.completed) {
        reportProgress(TOTAL_SIZE);
        return { ok: true, status: 200, statusText: 'OK', headers: {} };
      }
      uploadedBytes = status.uploadedBytes;
      reportProgress(uploadedBytes);
    } catch (err) {
      // If status check fails, start from beginning
      uploadedBytes = 0;
    }

    let finalHeaders: Record<string, string> = {};

    // Upload chunks until complete
    while (uploadedBytes < TOTAL_SIZE) {
      if (opts?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const chunkStart = uploadedBytes;
      const chunkEnd = Math.min(chunkStart + CHUNK_SIZE, TOTAL_SIZE);
      
      let retries = 0;
      let chunkSuccess = false;

      while (!chunkSuccess && retries <= MAX_RETRIES) {
        try {
          const result = await uploadChunk(chunkStart, chunkEnd);
          finalHeaders = result.headers;
          
          if (result.completed) {
            return { ok: true, status: 200, statusText: 'OK', headers: finalHeaders };
          }
          
          uploadedBytes = result.uploadedBytes;
          chunkSuccess = true;
          
        } catch (err: any) {
          if (err.name === 'AbortError') {
            throw err;
          }

          retries++;
          
          if (retries > MAX_RETRIES) {
            throw err;
          }

          // Exponential backoff
          const delay = Math.min(1000 * Math.pow(2, retries - 1), 30000);
          await new Promise(r => setTimeout(r, delay));

          // Check status before retry
          try {
            const status = await queryStatus();
            if (status.completed) {
              reportProgress(TOTAL_SIZE);
              return { ok: true, status: 200, statusText: 'OK', headers: finalHeaders };
            }
            uploadedBytes = status.uploadedBytes;
            reportProgress(uploadedBytes);
            
            if (uploadedBytes >= chunkEnd) {
              chunkSuccess = true;
            }
          } catch (statusErr) {
            // Continue with retry
          }
        }
      }
    }

    reportProgress(TOTAL_SIZE);
    return { ok: true, status: 200, statusText: 'Complete', headers: finalHeaders };
    
  } catch (err: any) {
    if (err.name === 'AbortError') {
      throw err;
    }
    return { 
      ok: false, 
      status: 0, 
      statusText: err.message || 'Unknown error',
      headers: {}
    };
  }
}