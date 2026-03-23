"use client";

import { useEffect, useMemo, useState } from "react";
import VideoPlayer from "../../../../../components/Video/VideoPlayer";
import { apiFetch } from "../../../../../lib/apiClient";
import { createDebouncedProgressSender } from "../../../../../lib/progress";

type VideoData = {
  id: number;
  title: string;
  description: string;
  youtube_url: string;
  next_video_id: number | null;
  locked: boolean;
  unlock_reason: string | null;
};

export default function VideoPage({ params }: { params: { subjectId: string; videoId: string } }) {
  const [video, setVideo] = useState<VideoData | null>(null);
  const [startPos, setStartPos] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const sender = useMemo(
    () =>
      createDebouncedProgressSender(async (seconds) => {
        await apiFetch(`/progress/videos/${params.videoId}`, {
          method: "POST",
          body: JSON.stringify({ last_position_seconds: Math.max(0, Math.floor(seconds)) })
        });
      }),
    [params.videoId]
  );

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/videos/${params.videoId}`).then(async (res) => {
      if (cancelled) return;
      const json = await res.json();
      if (!res.ok) {
        setErrorMessage(json?.error?.message ?? "Failed to load video");
        return;
      }
      const videoData: VideoData = json.data;
      setVideo(videoData);
      setErrorMessage(null);
      if (!videoData.locked) {
        const progressRes = await apiFetch(`/progress/videos/${params.videoId}`);
        if (progressRes.ok) {
          const progressJson = await progressRes.json();
          setStartPos(progressJson.data.last_position_seconds ?? 0);
        }
      }
    });
    return () => {
      cancelled = true;
      void sender.flush();
    };
  }, [params.videoId, sender]);

  if (errorMessage) return <p>{errorMessage}</p>;
  if (!video) return <p>Loading video...</p>;
  if (video.locked) return <p>{video.unlock_reason || "Complete previous video"}</p>;

  return (
    <section>
      <h3>{video.title}</h3>
      <p>{video.description}</p>
      <VideoPlayer
        youtubeUrl={video.youtube_url}
        startPositionSeconds={startPos}
        onProgress={(seconds) => sender.push(seconds)}
        onCompleted={async () => {
          await apiFetch(`/progress/videos/${params.videoId}`, {
            method: "POST",
            body: JSON.stringify({ last_position_seconds: 999999, is_completed: true })
          });
          if (video.next_video_id) {
            window.location.href = `/subjects/${params.subjectId}/video/${video.next_video_id}`;
          } else {
            alert("Subject complete!");
          }
        }}
      />
    </section>
  );
}
