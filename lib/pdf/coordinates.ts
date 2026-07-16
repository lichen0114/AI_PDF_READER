import type { NormalizedRect } from '@/types/pdf';

export type RectLike = {
  left: number;
  top: number;
  width: number;
  height: number;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function normalizeRect(rect: RectLike, container: RectLike): NormalizedRect {
  if (container.width <= 0 || container.height <= 0) {
    throw new Error('Cannot normalize against an empty page.');
  }

  const x = clamp01((rect.left - container.left) / container.width);
  const y = clamp01((rect.top - container.top) / container.height);
  const right = clamp01((rect.left + rect.width - container.left) / container.width);
  const bottom = clamp01((rect.top + rect.height - container.top) / container.height);

  return {
    x,
    y,
    width: Math.max(0, right - x),
    height: Math.max(0, bottom - y),
  };
}

export function rectsIntersect(a: NormalizedRect, b: NormalizedRect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function normalizedToCanvasRect(
  rect: NormalizedRect,
  canvasWidth: number,
  canvasHeight: number,
) {
  return {
    sx: Math.round(rect.x * canvasWidth),
    sy: Math.round(rect.y * canvasHeight),
    sw: Math.max(1, Math.round(rect.width * canvasWidth)),
    sh: Math.max(1, Math.round(rect.height * canvasHeight)),
  };
}

export function selectionBelongsToSinglePage(pageNumbers: number[]): number | null {
  const unique = [...new Set(pageNumbers.filter(Number.isFinite))];
  return unique.length === 1 ? unique[0] : null;
}
