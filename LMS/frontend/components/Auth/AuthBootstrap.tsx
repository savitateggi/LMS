"use client";

import { useEffect } from "react";
import { bootstrapAuthSession } from "../../lib/apiClient";
import { useAuthStore } from "../../store/authStore";

export default function AuthBootstrap() {
  const isBootstrapped = useAuthStore((s) => s.isBootstrapped);

  useEffect(() => {
    if (!isBootstrapped) {
      void bootstrapAuthSession();
    }
  }, [isBootstrapped]);

  return null;
}
