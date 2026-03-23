export type OrderedVideoState = { id: number; is_completed: boolean };

export function getAdjacentVideoIds(ordered: OrderedVideoState[], targetId: number) {
  const idx = ordered.findIndex((v) => v.id === targetId);
  if (idx < 0) return { previous_video_id: null, next_video_id: null };
  return {
    previous_video_id: idx > 0 ? ordered[idx - 1].id : null,
    next_video_id: idx < ordered.length - 1 ? ordered[idx + 1].id : null
  };
}

export function isVideoLocked(ordered: OrderedVideoState[], targetId: number) {
  const idx = ordered.findIndex((v) => v.id === targetId);
  if (idx <= 0) return false;
  return !ordered[idx - 1].is_completed;
}

export function getFirstUnlockedVideoId(ordered: OrderedVideoState[]) {
  for (let i = 0; i < ordered.length; i++) {
    if (i === 0 || ordered[i - 1].is_completed) return ordered[i].id;
  }
  return null;
}
