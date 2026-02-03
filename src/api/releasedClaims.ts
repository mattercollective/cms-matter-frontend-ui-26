import type { DataResponse } from "@/api/data";

export interface ReleasedClaim {
  album: string;
  artist: string;
  asset_id: string;
  asset_labels: string;
  asset_policy_block: string;
  asset_policy_id: string;
  asset_policy_monetize: string;
  asset_policy_track: string;
  asset_title: string;
  channel_display_name: string;
  channel_id: string;
  claim_created_date: string;
  claim_id: string;
  claim_origin: string;
  claim_policy_block: string;
  claim_policy_id: string;
  claim_policy_monetize: string;
  claim_policy_track: string;
  claim_status: string;
  claim_status_detail: string;
  claim_type: string;
  content_type: string;
  created_at: string;
  custom_id: string;
  director: string;
  engaged_views: number;
  episode_number: string;
  episode_title: string;
  grid: string;
  hfa_song_code: string;
  is_shorts_eligible: string;
  isrc: string;
  iswc: string;
  license_id: string | null;
  licenses: {
    name: string;
    organizations?: {
      name: string;
    };
  } | null;
  longest_match: number;
  manually_reclaimed?: boolean;
  matching_duration: number;
  organization: string;
  record_label: string;
  reference_id: string;
  reference_video_id: string;
  release_date: string;
  season: string;
  source: string;
  tms: string;
  upc: string;
  updated_at: string;
  uploader: string;
  video_duration_sec: number;
  video_id: string;
  video_matching_length: number;
  video_title: string;
  video_upload_date: string;
  views: number;
  writers: string;
}

export interface PaginatedReleasedClaimsResponse {
  data: ReleasedClaim[];
  prev: string;
  next: string;
  total: string;
}

// GET /api/released-claims?cursor=...&dir=...&date=...&source=...&search=...&license=...&organization=... -> list of released claims with pagination
export async function getReleasedClaims(cursor?: string, dir?: 'next' | 'prev', date?: string, source?: string, search?: string, license?: string, organization?: string): Promise<DataResponse<PaginatedReleasedClaimsResponse>> {
  const origin = (typeof window !== 'undefined' && window.location?.origin) ? window.location.origin : 'http://localhost';
  const url = new URL('/api/released-claims', origin);
  
  if (dir && cursor) {
    url.searchParams.set('dir', dir);
    url.searchParams.set('cursor', cursor);
  }
  
  if (date) {
    url.searchParams.set('date', date);
  }
  
  if (source) {
    url.searchParams.set('source', source);
  }
  
  if (search) {
    url.searchParams.set('search', search);
  }
  
  if (license) {
    url.searchParams.set('license', license);
  }
  
  if (organization) {
    url.searchParams.set('organization', organization);
  }
  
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
    try { 
      data = await res.json(); 
    } catch (_e) {
      return { ok: false };
    }
    
    // Normalize into PaginatedReleasedClaimsResponse
    const payload: PaginatedReleasedClaimsResponse = {
      data: Array.isArray(data?.data) ? data.data : [],
      prev: typeof data?.prev === 'string' && data.prev.trim().length > 0 ? data.prev : '',
      next: typeof data?.next === 'string' && data.next.trim().length > 0 ? data.next : '',
      total: typeof data?.total === 'string' ? data.total : '0/0',
    };
    
    return { ok: true, data: payload };
  } catch (_e) {
    return { ok: false };
  }
}

// DELETE /api/released-claims/{id} -> reclaim a released claim
export async function reclaimReleasedClaim(claimId: string): Promise<DataResponse<void>> {
  const origin = (typeof window !== 'undefined' && window.location?.origin) ? window.location.origin : 'http://localhost';
  const endpoint = `${origin}/api/released-claims/${encodeURIComponent(claimId)}`;
  
  try {
    const res = await fetch(endpoint, {
      method: "DELETE",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    });
    
    if (!res.ok) {
      return { ok: false };
    }
    
    return { ok: true };
  } catch (_e) {
    return { ok: false };
  }
}

// POST /api/released-claims -> create a manual release
export async function createManualRelease(claimId: string, organization: string, csrfToken?: string): Promise<DataResponse<void>> {
  const origin = (typeof window !== 'undefined' && window.location?.origin) ? window.location.origin : 'http://localhost';
  const endpoint = `${origin}/api/released-claims`;
  
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { 
        "Content-Type": "application/json",
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      },
      body: JSON.stringify({
        claim_id: claimId,
        organization: organization,
      }),
    });
    
    if (!res.ok) {
      return { ok: false };
    }
    
    return { ok: true };
  } catch (_e) {
    return { ok: false };
  }
}

// GET /api/released-claims/count/license/{id} -> get count of usage releases for a license
export async function getUsageReleasesCount(licenseId: string): Promise<DataResponse<{ count: number }>> {
  const origin = (typeof window !== 'undefined' && window.location?.origin) ? window.location.origin : 'http://localhost';
  const endpoint = `${origin}/api/released-claims/count/license/${encodeURIComponent(licenseId)}`;
  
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
    try { 
      data = await res.json(); 
    } catch (_e) {
      return { ok: false };
    }
    
    return { ok: true, data: { count: typeof data?.count === 'number' ? data.count : 0 } };
  } catch (_e) {
    return { ok: false };
  }
}
