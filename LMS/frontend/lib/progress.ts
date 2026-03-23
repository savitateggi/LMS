"use client";

type Fn = (seconds: number) => Promise<void>;

export function createDebouncedProgressSender(fn: Fn, waitMs = 1200) {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  let lastSeconds = 0;
  return {
    push(seconds: number) {
      lastSeconds = seconds;
      if (timeout) clearTimeout(timeout);
      timeout = setTimeout(() => {
        void fn(lastSeconds);
      }, waitMs);
    },
    flush() {
      if (timeout) clearTimeout(timeout);
      return fn(lastSeconds);
    }
  };
}
