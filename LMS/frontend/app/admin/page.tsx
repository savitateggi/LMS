"use client";

import { FormEvent, useState } from "react";
import AuthGuard from "../../components/Auth/AuthGuard";
import { apiFetch } from "../../lib/apiClient";

export default function AdminPage() {
  const [message, setMessage] = useState<string>("");

  const [subjectTitle, setSubjectTitle] = useState("");
  const [subjectSlug, setSubjectSlug] = useState("");
  const [subjectDescription, setSubjectDescription] = useState("");

  const [sectionSubjectId, setSectionSubjectId] = useState("");
  const [sectionTitle, setSectionTitle] = useState("");
  const [sectionOrder, setSectionOrder] = useState(0);

  const [videoSectionId, setVideoSectionId] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoOrder, setVideoOrder] = useState(0);
  const [videoDuration, setVideoDuration] = useState("");

  const [reorderSectionId, setReorderSectionId] = useState("");
  const [reorderSectionOrder, setReorderSectionOrder] = useState(0);

  const [reorderVideoId, setReorderVideoId] = useState("");
  const [reorderVideoOrder, setReorderVideoOrder] = useState(0);

  const parseMessage = async (res: Response) => {
    const json = await res.json();
    if (res.ok) {
      setMessage(`Success: ${JSON.stringify(json.data)}`);
      return;
    }
    setMessage(`Error: ${json?.error?.message ?? "Request failed"}`);
  };

  const createSubject = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch("/subjects", {
      method: "POST",
      body: JSON.stringify({
        title: subjectTitle,
        slug: subjectSlug,
        description: subjectDescription || undefined,
        is_published: true
      })
    });
    await parseMessage(res);
  };

  const createSection = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch(`/subjects/${sectionSubjectId}/sections`, {
      method: "POST",
      body: JSON.stringify({ title: sectionTitle, order_index: sectionOrder })
    });
    await parseMessage(res);
  };

  const createVideo = async (e: FormEvent) => {
    e.preventDefault();
    const duration = videoDuration ? Number(videoDuration) : undefined;
    const res = await apiFetch(`/subjects/sections/${videoSectionId}/videos`, {
      method: "POST",
      body: JSON.stringify({
        title: videoTitle,
        youtube_url: videoUrl,
        order_index: videoOrder,
        duration_seconds: duration
      })
    });
    await parseMessage(res);
  };

  const reorderSection = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch(`/subjects/sections/${reorderSectionId}/order`, {
      method: "PATCH",
      body: JSON.stringify({ order_index: reorderSectionOrder })
    });
    await parseMessage(res);
  };

  const reorderVideo = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch(`/subjects/videos/${reorderVideoId}/order`, {
      method: "PATCH",
      body: JSON.stringify({ order_index: reorderVideoOrder })
    });
    await parseMessage(res);
  };

  return (
    <AuthGuard>
      <section style={{ display: "grid", gap: 20 }}>
        <h1>Admin Content Tools</h1>
        {message ? <p>{message}</p> : null}

        <form onSubmit={createSubject} style={{ display: "grid", gap: 8, padding: 12, background: "#fff" }}>
          <h3>Create Subject</h3>
          <input placeholder="Title" value={subjectTitle} onChange={(e) => setSubjectTitle(e.target.value)} />
          <input placeholder="Slug" value={subjectSlug} onChange={(e) => setSubjectSlug(e.target.value)} />
          <textarea placeholder="Description" value={subjectDescription} onChange={(e) => setSubjectDescription(e.target.value)} />
          <button type="submit">Create Subject</button>
        </form>

        <form onSubmit={createSection} style={{ display: "grid", gap: 8, padding: 12, background: "#fff" }}>
          <h3>Create Section</h3>
          <input placeholder="Subject ID" value={sectionSubjectId} onChange={(e) => setSectionSubjectId(e.target.value)} />
          <input placeholder="Section title" value={sectionTitle} onChange={(e) => setSectionTitle(e.target.value)} />
          <input type="number" placeholder="Order index" value={sectionOrder} onChange={(e) => setSectionOrder(Number(e.target.value || 0))} />
          <button type="submit">Create Section</button>
        </form>

        <form onSubmit={createVideo} style={{ display: "grid", gap: 8, padding: 12, background: "#fff" }}>
          <h3>Create Video</h3>
          <input placeholder="Section ID" value={videoSectionId} onChange={(e) => setVideoSectionId(e.target.value)} />
          <input placeholder="Video title" value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} />
          <input placeholder="YouTube URL" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} />
          <input type="number" placeholder="Order index" value={videoOrder} onChange={(e) => setVideoOrder(Number(e.target.value || 0))} />
          <input type="number" placeholder="Duration seconds (optional)" value={videoDuration} onChange={(e) => setVideoDuration(e.target.value)} />
          <button type="submit">Create Video</button>
        </form>

        <form onSubmit={reorderSection} style={{ display: "grid", gap: 8, padding: 12, background: "#fff" }}>
          <h3>Reorder Section</h3>
          <input placeholder="Section ID" value={reorderSectionId} onChange={(e) => setReorderSectionId(e.target.value)} />
          <input type="number" placeholder="New order index" value={reorderSectionOrder} onChange={(e) => setReorderSectionOrder(Number(e.target.value || 0))} />
          <button type="submit">Update Section Order</button>
        </form>

        <form onSubmit={reorderVideo} style={{ display: "grid", gap: 8, padding: 12, background: "#fff" }}>
          <h3>Reorder Video</h3>
          <input placeholder="Video ID" value={reorderVideoId} onChange={(e) => setReorderVideoId(e.target.value)} />
          <input type="number" placeholder="New order index" value={reorderVideoOrder} onChange={(e) => setReorderVideoOrder(Number(e.target.value || 0))} />
          <button type="submit">Update Video Order</button>
        </form>
      </section>
    </AuthGuard>
  );
}
