"use client";

import { create } from "zustand";

type User = { id: number; email: string; name: string };

type AuthState = {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isBootstrapped: boolean;
  login: (user: User, accessToken: string) => void;
  logout: () => void;
  setBootstrapped: (value: boolean) => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isBootstrapped: false,
  login: (user, accessToken) => set({ user, accessToken, isAuthenticated: true }),
  logout: () => set({ user: null, accessToken: null, isAuthenticated: false }),
  setBootstrapped: (value) => set({ isBootstrapped: value })
}));
