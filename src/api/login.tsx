import { apiBaseUrl } from "@/api/data";
import type { LoginPayload, DataResponse } from "@/api/data";

// Re-export LoginPayload to allow importing from this module (backwards compatibility)
export type { LoginPayload };

// Login/out
export async function login(payload: LoginPayload): Promise<DataResponse> {
  const endpoint = apiBaseUrl + "/login";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: payload.email, password: payload.password }),
    });

    if (!res.ok) {
      return { ok: false };
    }

  let data: any = null;
  try { data = await res.json(); } catch (_e) {}
  return { ok: true, data };
  } catch (err: any) {
    return { ok: false };
  }
}

export async function logout(): Promise<DataResponse> {
  const endpoint = apiBaseUrl + "/logout";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
    });

    if (!res.ok) {
      return { ok: false };
    }

    return { ok: true };
  } catch (err: any) {
    return { ok: false };
  }
}

export async function authMe(): Promise<DataResponse> {
  const endpoint = apiBaseUrl + "/auth/me";

  try {
    const res = await fetch(endpoint, {
      method: "GET",
      credentials: "include",
    });

    if (!res.ok) {
      return { ok: false };
    }

    let data: any = null;
    try { data = await res.json(); } catch (e) {}

    return { ok: true, data: data };
  } catch (err: any) {
    return { ok: false };
  }
}