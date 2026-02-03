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
export async function getSignedUrlForBulkMatterAssetsUpdate(): Promise<DataResponse<{ signedURL: string }>> {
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
    let lastProgressTime = 0;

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
    xhr.timeout = 3600000; // 1 hour timeout to prevent infinite hangs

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

      // Throttle updates to ~100ms to avoid flooding the UI/React
      if (now - lastProgressTime >= 100 || evt.loaded === evt.total) {
        lastProgressTime = now;
        opts?.onProgress?.({
          loaded: evt.loaded,
          total: evt.total,
          percent: Math.min(100, Math.max(0, (evt.loaded / evt.total) * 100)),
          speedBps: emaSpeed,
          etaSeconds: isFinite(eta) ? eta : 0,
        });
      }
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
    xhr.ontimeout = () => reject(new Error('Upload timed out'));
    xhr.onabort = () => reject(new DOMException('Aborted', 'AbortError'));

    try {
      xhr.send(file);
    } catch (e) {
      reject(e);
    }
  });
}

/**
 * Upload a file to a pre-initialized Google Cloud Storage resumable upload session URI.
 * The backend has already created the session, so we upload directly using PUT requests.
 * Supports automatic retry and resumption on network failures.
 * https://cloud.google.com/storage/docs/resumable-uploads
 */
export async function uploadToGCSResumableWithProgress(
  uploadURL: string,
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
    chunkSize?: number; // chunk size in bytes, default 5MB, must be multiple of 256KB
    maxRetries?: number; // max retry attempts per chunk, default 3
  }
): Promise<{ ok: boolean; status: number; statusText: string }> {
  const chunkSize = opts?.chunkSize || 5 * 1024 * 1024; // 5MB default
  const maxRetries = opts?.maxRetries ?? 3;
  const contentType = opts?.contentType || (file instanceof File ? file.type : 'application/octet-stream') || 'application/octet-stream';
  
  let uploadedBytes = 0;
  let lastTime = Date.now();
  let lastLoaded = 0;
  let emaSpeed = 0;
  let lastProgressTime = 0;

  const updateProgress = (loaded: number) => {
    const now = Date.now();
    const dt = Math.max(1, now - lastTime) / 1000;
    const dBytes = loaded - lastLoaded;
    const instSpeed = dBytes / dt;
    
    emaSpeed = emaSpeed === 0 ? instSpeed : (0.2 * instSpeed + 0.8 * emaSpeed);
    const remaining = Math.max(0, file.size - loaded);
    const eta = emaSpeed > 0 ? remaining / emaSpeed : Infinity;

    lastTime = now;
    lastLoaded = loaded;

    if (now - lastProgressTime >= 100 || loaded === file.size) {
      lastProgressTime = now;
      opts?.onProgress?.({
        loaded,
        total: file.size,
        percent: Math.min(100, Math.max(0, (loaded / file.size) * 100)),
        speedBps: emaSpeed,
        etaSeconds: isFinite(eta) ? eta : 0,
      });
    }
  };

  // Query current upload status to support resumption
  const queryUploadStatus = async (): Promise<number> => {
    try {
      const response = await fetch(uploadURL, {
        method: 'PUT',
        headers: {
          'Content-Length': '0',
          'Content-Range': `bytes */${file.size}`,
        },
        signal: opts?.signal,
      });

      if (response.status === 308) {
        // Resume incomplete - check Range header
        const range = response.headers.get('Range');
        if (range) {
          const match = range.match(/bytes=0-(\d+)/);
          if (match) {
            return parseInt(match[1], 10) + 1;
          }
        }
        return 0;
      } else if (response.status === 200 || response.status === 201) {
        // Upload complete
        return file.size;
      }
    } catch (error) {
      // If status query fails, start from beginning
    }
    return 0;
  };

  // Upload a single chunk with retry logic
  const uploadChunk = async (start: number, end: number, retryCount = 0): Promise<boolean> => {
    if (opts?.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }

    const chunk = file.slice(start, end);
    const contentRange = `bytes ${start}-${end - 1}/${file.size}`;

    try {
      const response = await fetch(uploadURL, {
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
          'Content-Range': contentRange,
        },
        body: chunk,
        signal: opts?.signal,
      });

      if (response.status === 308) {
        // Resume incomplete - continue with next chunk
        uploadedBytes = end;
        updateProgress(uploadedBytes);
        return false; // Not complete yet
      } else if (response.status === 200 || response.status === 201) {
        // Upload complete
        uploadedBytes = file.size;
        updateProgress(uploadedBytes);
        return true; // Complete
      } else if (response.status >= 500 && retryCount < maxRetries) {
        // Server error - retry after delay
        await new Promise(resolve => setTimeout(resolve, Math.min(1000 * Math.pow(2, retryCount), 10000)));
        return uploadChunk(start, end, retryCount + 1);
      } else {
        throw new Error(`Upload failed with status ${response.status}: ${response.statusText}`);
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw error;
      }
      
      // Network error - retry after checking status
      if (retryCount < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, Math.min(1000 * Math.pow(2, retryCount), 10000)));
        
        // Query upload status to see where we left off
        try {
          const currentBytes = await queryUploadStatus();
          if (currentBytes >= end) {
            // This chunk was already uploaded
            uploadedBytes = end;
            updateProgress(uploadedBytes);
            return currentBytes >= file.size;
          } else if (currentBytes > start) {
            // Partial upload - retry from where we left off
            return uploadChunk(currentBytes, end, retryCount + 1);
          }
        } catch (statusError) {
          // If status query fails, retry the original chunk
        }
        
        return uploadChunk(start, end, retryCount + 1);
      }
      
      throw error;
    }
  };

  try {
    // Check if there's a previous upload to resume
    uploadedBytes = await queryUploadStatus();
    
    if (uploadedBytes >= file.size) {
      // Already complete
      updateProgress(file.size);
      return { ok: true, status: 200, statusText: 'OK' };
    }

    updateProgress(uploadedBytes);

    // Upload remaining chunks
    while (uploadedBytes < file.size) {
      if (opts?.signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      const start = uploadedBytes;
      const end = Math.min(start + chunkSize, file.size);
      
      const isComplete = await uploadChunk(start, end);
      if (isComplete) {
        break;
      }
    }

    return { ok: true, status: 200, statusText: 'OK' };
  } catch (error: any) {
    if (error.name === 'AbortError') {
      throw error;
    }
    throw error;
  }
}
