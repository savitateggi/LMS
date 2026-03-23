"use client";

import { useEffect, useRef } from "react";
import YouTube, { YouTubeEvent, YouTubePlayer } from "react-youtube";

type Props = {
  youtubeUrl: string;
  startPositionSeconds: number;
  onProgress: (seconds: number) => void;
  onCompleted: () => void;
};

function extractVideoId(url: string) {
  const match = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match?.[1] ?? url;
}

export default function VideoPlayer({ youtubeUrl, startPositionSeconds, onProgress, onCompleted }: Props) {
  const playerRef = useRef<YouTubePlayer | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const completedRef = useRef(false);

  const flushProgress = async () => {
    const seconds = Math.floor((await playerRef.current?.getCurrentTime()) ?? 0);
    onProgress(seconds);
  };

  const clearTicker = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  const onStateChange = (event: YouTubeEvent<number>) => {
    if (event.data === 1) {
      clearTicker();
      intervalRef.current = setInterval(flushProgress, 5000);
    } else {
      clearTicker();
      void flushProgress();
    }

    if (event.data === 0 && !completedRef.current) {
      completedRef.current = true;
      onCompleted();
    }
  };

  useEffect(() => () => clearTicker(), []);

  return (
    <YouTube
      videoId={extractVideoId(youtubeUrl)}
      onReady={(event) => {
        playerRef.current = event.target;
      }}
      onStateChange={onStateChange}
      opts={{ playerVars: { start: Math.max(0, Math.floor(startPositionSeconds)) } }}
    />
  );
}
