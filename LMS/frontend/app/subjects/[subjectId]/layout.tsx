"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import SubjectSidebar from "../../../components/Sidebar/SubjectSidebar";
import AuthGuard from "../../../components/Auth/AuthGuard";
import { apiFetch } from "../../../lib/apiClient";

type TreeSection = {
  id: number;
  title: string;
  order_index: number;
  videos: { id: number; title: string; order_index: number; is_completed: boolean; locked: boolean }[];
};

export default function SubjectLayout({
  children,
  params
}: {
  children: ReactNode;
  params: { subjectId: string };
}) {
  const [sections, setSections] = useState<TreeSection[]>([]);
  const [title, setTitle] = useState("Subject");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/subjects/${params.subjectId}/enroll`, { method: "POST" })
      .then(() => apiFetch(`/subjects/${params.subjectId}/tree`))
      .then(async (res) => {
        if (cancelled) return;
        const data = await res.json();
        if (!res.ok) {
          setMessage(data?.error?.message ?? "Failed to load subject tree");
          return;
        }
        setSections(data.sections || data.data?.sections || []);
        setTitle(data.title || data.data?.title || "Subject");
        setMessage(null);
      });
    return () => {
      cancelled = true;
    };
  }, [params.subjectId]);

  return (
    <AuthGuard>
      <div style={{ display: "flex", minHeight: "80vh", gap: 16 }}>
        <SubjectSidebar subjectId={params.subjectId} sections={sections} />
        <section style={{ flex: 1 }}>
          <h2>{title}</h2>
          {message ? <p>{message}</p> : null}
          {children}
        </section>
      </div>
    </AuthGuard>
  );
}
