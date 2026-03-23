"use client";

import { useEffect } from "react";
import { apiFetch } from "../../../lib/apiClient";

export default function SubjectPage({ params }: { params: { subjectId: string } }) {
  useEffect(() => {
    apiFetch(`/subjects/${params.subjectId}/enroll`, { method: "POST" }).then(() => {
      apiFetch(`/subjects/${params.subjectId}/first-video`).then(async (res) => {
        if (!res.ok) return;
        const json = await res.json();
        const videoId = json?.data?.video_id;
        if (videoId) window.location.href = `/subjects/${params.subjectId}/video/${videoId}`;
      });
    });
  }, [params.subjectId]);

  return <p>Loading first unlocked video...</p>;
}
