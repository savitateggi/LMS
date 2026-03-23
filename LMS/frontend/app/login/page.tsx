"use client";

import { FormEvent, useState } from "react";
import { apiFetch } from "../../lib/apiClient";
import { useAuthStore } from "../../store/authStore";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const login = useAuthStore((s) => s.login);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }, false);
    const json = await res.json();
    if (!res.ok) return setError(json?.error?.message ?? "Login failed");
    login(json.data.user, json.data.access_token);
    window.location.href = "/";
  };

  return (
    <form onSubmit={onSubmit}>
      <h1>Login</h1>
      <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit">Login</button>
      {error ? <p>{error}</p> : null}
    </form>
  );
}
