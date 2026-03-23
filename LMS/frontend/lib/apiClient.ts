"use client";

import { API_BASE_URL } from "./config";
import { useAuthStore } from "../store/authStore";

let refreshingPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshingPromise) {
    refreshingPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: "POST",
          credentials: "include"
        });
        if (!res.ok) return null;
        const json = await res.json();
        const token = json?.data?.access_token as string | undefined;
        if (!token) return null;
        const user = useAuthStore.getState().user;
        if (user) useAuthStore.getState().login(user, token);
        return token;
      } finally {
        refreshingPromise = null;
      }
    })();
  }
  return refreshingPromise;
}

export async function apiFetch(path: string, init?: RequestInit, retry = true) {
  const token = useAuthStore.getState().accessToken;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined)
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: "include" });
  if (res.status !== 401 || !retry) return res;

  const newToken = await refreshAccessToken();
  if (!newToken) {
    useAuthStore.getState().logout();
    if (typeof window !== "undefined") window.location.href = "/login";
    return res;
  }

  const retryHeaders = { ...headers, Authorization: `Bearer ${newToken}` };
  return fetch(`${API_BASE_URL}${path}`, { ...init, headers: retryHeaders, credentials: "include" });
}

export async function bootstrapAuthSession() {
  const token = await refreshAccessToken();
  if (!token) {
    useAuthStore.getState().logout();
    useAuthStore.getState().setBootstrapped(true);
    return;
  }

  const res = await fetch(`${API_BASE_URL}/users/me`, {
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include"
  });

  if (!res.ok) {
    useAuthStore.getState().logout();
    useAuthStore.getState().setBootstrapped(true);
    return;
  }

  const json = await res.json();
  const user = json?.data;
  if (user) {
    useAuthStore.getState().login(
      { id: Number(user.id), email: String(user.email), name: String(user.name) },
      token
    );
  }
  useAuthStore.getState().setBootstrapped(true);
}
