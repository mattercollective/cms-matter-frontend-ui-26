import { getCookie } from "@/api/data";
import type { DataResponse, ProfileResult } from "@/api/data";

export const ProfileAccess = { Admin: 'admin', Normal: 'normal' } as const;
export type ProfileAccess = typeof ProfileAccess[keyof typeof ProfileAccess];
export type ProfileOrder = 'name' | 'email';

// Creation payload (password omitted; adjust fields if backend expects different ones)
export interface CreateProfilePayload {
  email: string;
  name: string;
  is_admin: boolean;
  organizations?: string[]; // optional mapping organizations to associate
}

// Update payload (partial). Keep keys optional.
export type EditProfilePayload = Partial<CreateProfilePayload>;

// Fetch all profiles. Returns DataResponse holding an array of ProfileResult.
// Mirrors the error-handling and parsing style used in orgs.tsx.
export async function getProfiles(search: string = '', access: ProfileAccess | undefined, order: ProfileOrder): Promise<DataResponse<ProfileResult[]>> {
  const url = new URL('/api/admin/profiles', typeof window !== 'undefined' ? window.location.origin : 'http://localhost');
  const trimmed = search.trim();
  if (trimmed.length > 0) url.searchParams.set('search', trimmed);
  if (access) url.searchParams.set('access', access);
  // required ordering constraint: 'name' | 'email'
  url.searchParams.set('order', order);
  const endpoint = url.toString();
  try {
    const res = await fetch(endpoint, { method: 'GET', credentials: 'include', headers: { 'Content-Type': 'application/json' } });
    if (!res.ok) { return { ok: false, data: undefined }; }
    let data: any = null; try { data = await res.json(); } catch(_e) {}
    return { ok: true, data };
  } catch(_e) {
    return { ok: false, data: undefined };
  }
}

// Fetch a single profile by id
export async function getProfile(id: string): Promise<DataResponse<ProfileResult>> {
  const endpoint = '/api/admin/profiles/' + encodeURIComponent(id);
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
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

// Create a new profile
export async function createProfile(payload: CreateProfilePayload): Promise<DataResponse<ProfileResult>> {
  const endpoint = '/api/admin/profiles';
  const csrf = getCookie('csrf');
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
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
  } catch(_e) {
    return { ok: false };
  }
}

// Partial update of a profile
export async function editProfile(id: string, updates: EditProfilePayload): Promise<DataResponse<ProfileResult>> {
  const endpoint = '/api/admin/profiles/' + encodeURIComponent(id);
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
    let data: any = null; try { data = await res.json(); } catch(_e) {}
    return { ok: true, data };
  } catch(_e) {
    return { ok: false };
  }
}

// Delete a profile
export async function deleteProfile(id: string): Promise<DataResponse<ProfileResult | undefined>> {
  const endpoint = '/api/admin/profiles/' + encodeURIComponent(id);
  const csrf = getCookie('csrf');
  try {
    const res = await fetch(endpoint, {
      method: 'DELETE',
      credentials: 'include',
      headers: {
        ...(csrf ? { 'X-CSRF-Token': csrf } : {})
      }
    });
    if (!res.ok) {
      return { ok: false };
    }
    let data: any = undefined; try { data = await res.json(); } catch(_e) {}
    return { ok: true, data };
  } catch(_e) {
    return { ok: false };
  }
}
