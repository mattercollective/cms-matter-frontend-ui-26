import { apiBaseUrl } from "@/api/data";
import type { LoginPayload, DataResponse, OTPPayload } from "@/api/data";

// Re-export LoginPayload to allow importing from this module (backwards compatibility)
export type { LoginPayload };

// Request a one-time passcode (OTP) be sent to the user's email.
// Posts { email } to /auth/otp and returns a DataResponse (no specific data expected).
export async function requestOtp(payload: OTPPayload): Promise<DataResponse> {
  const endpoint = apiBaseUrl + "/auth/otp";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: payload.email }),
    });

    if (!res.ok) {
      return { ok: false };
    }

    // Some backends may return { ok: true } or additional metadata; attempt parse.
    let data: any = null;
    try { data = await res.json(); } catch (_e) {}
    return { ok: true, data };
  } catch (_err: any) {
    return { ok: false };
  }
}

// Login/out
export async function login(payload: LoginPayload): Promise<DataResponse> {
  const endpoint = apiBaseUrl + "/login"; // assuming OTP-based login endpoint unchanged

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      // Updated to send token instead of password for OTP-based flow
      body: JSON.stringify({ email: payload.email, token: payload.token }),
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