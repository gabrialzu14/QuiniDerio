/** An independent notice: reading it never changes predictions or points. */
export const FAREWELL_STORY = {
  announcementId: "farewell-story-2026-11-30-v3",
  /** Shown in this order (the file numbers are the order they were received). The first one is a text screenshot, so it is fitted instead of cropped. */
  photos: ["/farewell/1.webp", "/farewell/2.webp", "/farewell/5.webp", "/farewell/4.webp", "/farewell/3.webp"],
  song: "/farewell/song.mp3",
  secondsPerPhoto: 5,
} as const;

export const FAREWELL_PHOTO_MS = FAREWELL_STORY.secondsPerPhoto * 1000;

/** Forward: the story stops on the last photo (with its close button); it only wraps around when `loop` is asked for. */
export function nextPhoto(index: number, count: number, loop = false): number {
  if (count <= 0) return 0;
  if (index + 1 < count) return Math.max(0, index + 1);
  return loop ? 0 : count - 1;
}

export function previousPhoto(index: number): number {
  return Math.max(0, index - 1);
}

/**
 * The close button appears when the last photo is reached and, once the story has run to its end and
 * restarted (`finished`), stays fixed on every photo.
 */
export function closeVisible(index: number, count: number, finished = false): boolean {
  return count > 0 && (finished || index === count - 1);
}

/** The first pass is mandatory: nobody can skip ahead until the whole story has been seen once. */
export function canSkipForward(finished: boolean): boolean {
  return finished;
}

/** One progress bar per photo: finished, filling, or still empty (0–100). */
export function progressWidths(index: number, elapsedMs: number, count: number, photoMs = FAREWELL_PHOTO_MS): number[] {
  const filling = Math.max(0, Math.min(100, (elapsedMs / photoMs) * 100));
  return Array.from({length: count}, (_, i) => (i < index ? 100 : i === index ? filling : 0));
}

/** A swipe changes photo; a short tap on the left third goes back, anywhere else forward. */
export function gestureTarget(dx: number, dy: number, held: number, moved: boolean, x: number, width: number): "next" | "previous" | "stay" {
  if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "next" : "previous";
  if (!moved && held < 260) return x < width * 0.35 ? "previous" : "next";
  return "stay";
}

export const FAREWELL_VOLUME_STEP = 0.1;

/** Volume lives between 0 and 1 in whole percent steps. */
export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

/** Arrow up / down on the keyboard: ten percent at a time. */
export function stepVolume(current: number, direction: 1 | -1): number {
  return clampVolume(current + direction * FAREWELL_VOLUME_STEP);
}
