import { apiBaseUrl } from "@/api/data";
import type { DataResponse, OrganizationResult } from "@/api/data";
// NOTE: CreateOrganizationPayload should be exported from data.tsx. If TypeScript
// path resolution fails to see it (seen in build), declare a compatible local type.
// Keep in sync with source definition.
export interface CreateOrganizationPayload { name: string; parent?: string; }

// Returns either a single OrganizationResult (root) or an array of roots.
export async function getOrganizations(search: string): Promise<DataResponse<OrganizationResult | OrganizationResult[]>> {
  const baseEndpoint = apiBaseUrl + "/organizations";
  const url: URL = new URL(baseEndpoint);
  if (search.length > 0) {
    const params: URLSearchParams = url.searchParams;
    params.set("search", search);
  }
  const endpoint: string = url.toString();

  try {
    const res = await fetch(endpoint, {
      method: "GET",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });

    if (!res.ok) {
      return { ok: false, data: undefined };
    }

  let data: any = null;
  try { data = await res.json(); } catch (_e) {}
  return { ok: true, data };
  } catch (err: any) {
    return { ok: false, data: undefined };
  }
}

export async function downloadOrganizations(search: string) {
    const baseEndpoint = apiBaseUrl + "/download/organizations";
    const url: URL = new URL(baseEndpoint);
    if (search.length > 0) {
        const params: URLSearchParams = url.searchParams;
        params.set("search", search);
    }
    const endpoint: string = url.toString();
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include'
    });
    if (!res.ok) {
      return { ok: false, error: `Failed with status ${res.status}` };
    }

    // Assume server returns CSV. Fall back to text if content-type not set.
    const contentType = res.headers.get('content-type') || 'text/csv';
    const disposition = res.headers.get('content-disposition');
    let filename = 'organizations.csv';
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

// Helper to read a cookie value (simple; not RFC exhaustive)
function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[-.\\]/g, r => '\\' + r) + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

// Create a new organization. Accepts name and optional parent id.
// Returns the created OrganizationResult (server should respond with it) inside DataResponse.
export async function createOrganization(payload: CreateOrganizationPayload): Promise<DataResponse<OrganizationResult>> {
  const endpoint = apiBaseUrl + '/organizations';
  const csrf = getCookie('csrf');
  console.log(csrf);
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
    let data: any = null;
    try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (e) {
    return { ok: false };
  }
}

// Partial update an existing organization by id. "updates" can contain name and/or parent.
export async function editOrganization(id: string, updates: Partial<CreateOrganizationPayload>): Promise<DataResponse<OrganizationResult>> {
  const endpoint = apiBaseUrl + '/organizations/' + encodeURIComponent(id);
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

// Delete an organization by id. Returns ok true/false; server may return deleted object or nothing.
export async function deleteOrganization(id: string): Promise<DataResponse<OrganizationResult | undefined>> {
  const endpoint = apiBaseUrl + '/organizations/' + encodeURIComponent(id);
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
    let data: any = undefined;
    try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}