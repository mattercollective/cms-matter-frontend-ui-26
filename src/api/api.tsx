const apiBaseUrl = "https://dev-cms-matter-781883759589.us-central1.run.app";

export type LoginPayload = {
  email: string;
  password: string;
};

export type LoginResult = {
  ok: boolean;
  data: any;
};

export async function login(payload: LoginPayload): Promise<LoginResult> {
  const endpoint = apiBaseUrl + "/login";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: payload.email, password: payload.password }),
    });

    if (!res.ok) {
      return { ok: false, data: {} };
    }

    let data: any = null;
    try { data = await res.json(); } catch (e) {}

    return { ok: true, data: data };
  } catch (err: any) {
    return { ok: false, data: {} };
  }
}

export async function authMe(): Promise<LoginResult> {
  const endpoint = apiBaseUrl + "/auth/me";

  try {
    const res = await fetch(endpoint, {
      method: "GET",
      credentials: "include",
    });

    if (!res.ok) {
      return { ok: false, data: {} };
    }

    let data: any = null;
    try { data = await res.json(); } catch (e) {}

    return { ok: true, data: data };
  } catch (err: any) {
    return { ok: false, data: {} };
  }
}