"use client";

import { useAuthStore } from "../../store/authStore";
import AuthGuard from "../../components/Auth/AuthGuard";

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  return (
    <AuthGuard>
      <section>
        <h1>Profile</h1>
        <p>Name: {user?.name}</p>
        <p>Email: {user?.email}</p>
      </section>
    </AuthGuard>
  );
}
