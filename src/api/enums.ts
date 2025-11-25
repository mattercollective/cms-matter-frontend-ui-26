import type { DataResponse } from '@/api/data';

// Keep a nominal type for consumers that expect objects, but we will
// return exactly what the API provides (typically an array of objects
// with { code, name } fields). If the backend shape differs, callers
// should handle it accordingly.
export type Territory = any;
export type Genre = any;

// GET /api/enums/territories -> return the raw array from the API
export async function getTerritories(): Promise<DataResponse<Territory[]>> {
  const endpoint = '/api/enums/territories';
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) return { ok: false };
    let raw: any = null;
    try { raw = await res.json(); } catch (_e) {}

    if (Array.isArray(raw)) {
      return { ok: true, data: raw };
    }
    if (Array.isArray(raw?.data)) {
      return { ok: true, data: raw.data };
    }
    return { ok: false };
  } catch (_e) {
    return { ok: false };
  }
}

// GET /api/enums/genres -> return the raw array from the API
export async function getGenres(): Promise<DataResponse<Genre[]>> {
  const endpoint = '/api/enums/genres';
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) return { ok: false };
    let raw: any = null;
    try { raw = await res.json(); } catch (_e) {}

    if (Array.isArray(raw)) {
      return { ok: true, data: raw };
    }
    if (Array.isArray(raw?.data)) {
      return { ok: true, data: raw.data };
    }
    return { ok: false };
  } catch (_e) {
    return { ok: false };
  }
}

export type ParentalWarning = string | { name?: string; value?: string; code?: string };
export type VisibilityMode = string;

// GET /api/enums/visibility-modes -> return the raw array from the API
export async function getVisibilityModes(): Promise<DataResponse<VisibilityMode[]>> {
  const endpoint = '/api/enums/visibility-modes';
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) return { ok: false };
    let raw: any = null;
    try { raw = await res.json(); } catch (_e) {}

    if (Array.isArray(raw)) {
      return { ok: true, data: raw };
    }
    if (Array.isArray(raw?.data)) {
      return { ok: true, data: raw.data };
    }
    return { ok: false };
  } catch (_e) {
    return { ok: false };
  }
}

// GET /api/enums/parental-warnings -> return the raw array from the API
export async function getParentalWarnings(): Promise<DataResponse<ParentalWarning[]>> {
  const endpoint = '/api/enums/parental-warnings';
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) return { ok: false };
    let raw: any = null;
    try { raw = await res.json(); } catch (_e) {}

    if (Array.isArray(raw)) {
      return { ok: true, data: raw };
    }
    if (Array.isArray(raw?.data)) {
      return { ok: true, data: raw.data };
    }
    return { ok: false };
  } catch (_e) {
    return { ok: false };
  }
}
