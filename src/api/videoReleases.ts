import type { DataResponse } from '@/api/data';
import { getCookie } from '@/api/data';

export interface VideoReleasePayload {
  video_file: string | number | null;
  delivery_type: string | null;
  delivery_method: string | null;
  channel: string | null;
  organization: string | null;
  video_title?: string;
  description?: string;
  visibility?: string;
  keywords?: string[];
  contains_ai_content?: boolean;
  match_policy?: string;
  custom_id?: string;
  territories?: string[];
  schedule_time?: string;
  song_title?: string;
  artist?: string[];
  featured_artist?: string[];
  genre?: string;
  subgenre?: string;
  copyright_year?: string;
  copyright_text?: string;
  release_date?: string;
  composers?: string[];
  producers?: string[];
  directors?: string[];
  explicit?: string;
  audio_isrc?: string;
  video_isrc?: string;
  upc?: string;
  thumbnail?: string;
  asset_labels?: string[];
  made_for_kids?: boolean;
}

export interface VideoRelease {
  id: string | number;
  delivery_method: string;
  delivery_type: string;
  song_title: string;
  artist: string[];
  featured_artist: string[];
  audio_isrc: string;
  video_isrc: string;
  upc: string;
  video_title: string;
  channel: string;
  video_file: string | number;
  updated_at: string;
  organization: string;
  thumbnail?: string;
}

export interface PaginatedVideoReleasesResponse {
  data: VideoRelease[];
  prev: string;
  next: string;
  total: string;
}

// GET /api/video-releases
export async function getVideoReleases(search?: string): Promise<DataResponse<VideoRelease[]>> {
  try {
    const url = new URL('/api/video-releases', window.location.origin);
    if (search && search.trim()) {
      url.searchParams.set('search', search.trim());
    }
    
    const res = await fetch(url.toString(), {
      method: 'GET',
      credentials: 'include',
    });

    if (!res.ok) {
      return { ok: false };
    }

    let paginatedResponse: PaginatedVideoReleasesResponse | null = null;
    try {
      paginatedResponse = await res.json();
    } catch (_e) {
      return { ok: false };
    }

    // Extract the data array from the paginated response
    const data = paginatedResponse?.data || [];
    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// POST /api/video-releases
export async function createVideoRelease(payload: VideoReleasePayload): Promise<DataResponse> {
  try {
    const csrf = getCookie('csrf');

    const res = await fetch('/api/video-releases', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return { ok: false };
    }

    let data: any = null;
    try {
      data = await res.json();
    } catch (_e) {}

    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

// PATCH /api/video-releases/{id}
export async function updateVideoRelease(id: string | number, payload: VideoReleasePayload): Promise<DataResponse> {
  try {
    const csrf = getCookie('csrf');

    const res = await fetch(`/api/video-releases/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      return { ok: false };
    }

    let data: any = null;
    try {
      data = await res.json();
    } catch (_e) {}

    return { ok: true, data };
  } catch (_e) {
    return { ok: false };
  }
}

