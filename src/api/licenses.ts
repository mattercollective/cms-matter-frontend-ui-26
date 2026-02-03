import { getCookie } from '@/api/data';
import type { DataResponse } from '@/api/data';

export interface LicenseCreatePayload {
  name: string;
  type: string;
  value: string;
  start_date: string; // YYYY-MM-DD
  end_date?: string; // YYYY-MM-DD (optional)
  scope: string;
  organization: string; // organizations.id (uuid)
}

export interface License {
  id: string;
  name: string;
  type: string;
  value: string;
  start_date: string;
  end_date?: string;
  scope: string;
  organization: string;
  organizations?: {
    name: string;
  };
  created_at?: string;
  updated_at?: string;
}

export async function createLicense(payload: LicenseCreatePayload): Promise<DataResponse<License>> {
  const csrf = getCookie('csrf');
  try {
    const res = await fetch('/api/licenses', {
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
    try {
      data = await res.json();
    } catch (_e) {
      // Response might not have JSON body
    }
    
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

export interface PaginatedLicensesResponse {
  data: License[];
  prev: string;
  next: string;
  total: string;
}

export async function getLicenses(search?: string, cursor?: string, dir?: 'next' | 'prev', method?: 'asc' | 'desc', organization?: string): Promise<DataResponse<PaginatedLicensesResponse>> {
  const csrf = getCookie('csrf');
  const origin = (typeof window !== 'undefined' && window.location?.origin) ? window.location.origin : 'http://localhost';
  const url = new URL('/api/licenses', origin);
  
  if (search) {
    url.searchParams.set('search', search);
  }
  
  if (dir && cursor) {
    url.searchParams.set('dir', dir);
    url.searchParams.set('cursor', cursor);
  }
  
  if (method) {
    url.searchParams.set('method', method);
  }
  
  if (organization) {
    url.searchParams.set('organization', organization);
  }
  
  const endpoint = url.toString();
  
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {})
      }
    });
    
    if (!res.ok) {
      return { ok: false };
    }
    
    let data: any = null;
    try {
      data = await res.json();
    } catch (_e) {
      // Response might not have JSON body
    }
    
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

export async function getLicense(id: string): Promise<DataResponse<License>> {
  const endpoint = '/api/licenses/' + encodeURIComponent(id);
  const csrf = getCookie('csrf');
  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {})
      }
    });
    
    if (!res.ok) {
      return { ok: false };
    }
    
    let data: any = null;
    try {
      data = await res.json();
    } catch (_e) {
      // Response might not have JSON body
    }
    
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

export async function deleteLicense(id: string): Promise<DataResponse<License | undefined>> {
  const endpoint = '/api/licenses/' + encodeURIComponent(id);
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
