"use client";

import Link from "next/link";
import { apiFetch } from "../../lib/apiClient";
import { useAuthStore } from "../../store/authStore";

export default function HeaderNav() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);

  const onLogout = async () => {
    await apiFetch("/auth/logout", { method: "POST" }, false);
    logout();
    window.location.href = "/login";
  };

  const onLogoutAll = async () => {
    await apiFetch("/auth/logout-all", { method: "POST" });
    logout();
    window.location.href = "/login";
  };

  return (
    <nav style={{ display: "flex", gap: 16, alignItems: "center" }}>
      <Link href="/">Home</Link>
      <Link href="/profile">Profile</Link>
      {isAuthenticated ? <Link href="/admin">Admin</Link> : null}
      {!isAuthenticated ? (
        <>
          <Link href="/login">Login</Link>
          <Link href="/register">Register</Link>
        </>
      ) : (
        <>
          <button type="button" onClick={onLogout}>Logout</button>
          <button type="button" onClick={onLogoutAll}>Logout All</button>
        </>
      )}
    </nav>
  );
}
