"use client";

import { API_BASE_URL } from "./api";
import { clearTokens, readAccessToken, readRefreshToken, saveTokens } from "./auth-store";

interface RefreshResponse {
  accessToken: string;
  expiresIn: string;
}

let refreshingPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = readRefreshToken();
  if (!refreshToken) return null;

  if (!refreshingPromise) {
    refreshingPromise = (async () => {
      const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken })
      });
      if (!response.ok) return null;
      const result = (await response.json()) as RefreshResponse;
      saveTokens({ accessToken: result.accessToken, refreshToken });
      return result.accessToken;
    })().finally(() => {
      refreshingPromise = null;
    });
  }

  return refreshingPromise;
}

export async function authedFetch(input: string, init?: RequestInit): Promise<Response> {
  const withAuth = (token: string) => ({
    ...(init ?? {}),
    headers: {
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`
    }
  });

  let accessToken = readAccessToken();
  if (!accessToken) {
    clearTokens();
    return new Response(null, { status: 401 });
  }

  let response = await fetch(input, withAuth(accessToken));
  if (response.status !== 401) return response;

  const refreshed = await refreshAccessToken();
  if (!refreshed) {
    clearTokens();
    return response;
  }

  accessToken = refreshed;
  response = await fetch(input, withAuth(accessToken));
  if (response.status === 401) {
    clearTokens();
  }
  return response;
}
