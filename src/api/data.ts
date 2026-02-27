// apiBaseUrl removed: all API calls should use relative paths to current origin.

// Generic "envelope" style response used across simple endpoints.
// When ok === true, optional data may be present (depends on endpoint).
export interface DataResponse<T = any> {
  ok: boolean;
  data?: T;
}

// Auth specific payload & result helpers
export interface OTPPayload {
  email: string;
}

export interface LoginPayload {
  email: string;
  token: string; // one-time passcode
}

// Some code (earlier iterations) imported LoginResult; re‑introduce it
// as an alias of the generic DataResponse carrying a profile or similar.
// This prevents build errors if legacy imports remain.
export type LoginResult<T = any> = DataResponse<T>;

// Organization tree node as returned by backend. Timestamps are left as string (ISO)
// here because JSON responses will deliver them as strings; callers can new Date().
export interface OrganizationResult {
  id: string;
  name: string;
  created_at: string; // was Date – changed to string to reflect actual JSON payload shape
  updated_at: string; // was Date – changed to string for consistency
  parent_id?: string | null;
  parent_name?: string | null;
  children?: OrganizationResult[];
  num_of_children?: number;
  base_split?: number;
  contract_base_id?: string | null;
  contract_base_matter_split?: number | null;
  contract_base_pay_parent?: boolean | null;
  payee_id?: string | null;
  payee_name?: string | null;
}

export interface ProfileResult {
  id: string;
  email: string;
  name: string;
  is_admin: boolean;
  created_at: string; // align with API string dates
  updated_at: string;
  organizations: OrganizationResult[];
  user_permissions?: {
    can_access_licensing?: boolean;
  };
}

// Re‑export a runtime type guard helper (optional future use)
export function isDataResponse(value: any): value is DataResponse<any> {
  return value && typeof value === 'object' && typeof value.ok === 'boolean';
}

// Shared simple cookie reader. Not RFC exhaustive; suitable for CSRF token retrieval.
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[-.\\/]/g, r => '\\' + r) + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}
