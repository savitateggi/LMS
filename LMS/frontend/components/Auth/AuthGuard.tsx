"use client";

import { ReactNode, useEffect } from "react";
import { useAuthStore } from "../../store/authStore";

export default function AuthGuard({ children }: { children: ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isBootstrapped = useAuthStore((s) => s.isBootstrapped);

  useEffect(() => {
    if (isBootstrapped && !isAuthenticated) {
      window.location.href = "/login";
    }
  }, [isAuthenticated, isBootstrapped]);

  if (!isBootstrapped) return <p>Checking session...</p>;
  if (!isAuthenticated) return <p>Redirecting to login...</p>;
  return <>{children}</>;
}
