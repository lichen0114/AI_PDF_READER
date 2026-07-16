import { normalizedToCanvasRect } from '@/lib/pdf/coordinates';
import type { NormalizedRect } from '@/types/pdf';

export function cropCanvasRegion(canvas: HTMLCanvasElement, rect: NormalizedRect, maxDimension = 1600): string {
  const { sx, sy, sw, sh } = normalizedToCanvasRect(rect, canvas.width, canvas.height);
  const scale = Math.min(1, maxDimension / Math.max(sw, sh));
  const output = document.createElement('canvas');
  output.width = Math.max(1, Math.round(sw * scale));
  output.height = Math.max(1, Math.round(sh * scale));
  const context = output.getContext('2d');
  if (!context) throw new Error('Your browser could not create an image crop.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, output.width, output.height);
  context.drawImage(canvas, sx, sy, sw, sh, 0, 0, output.width, output.height);
  return output.toDataURL('image/png');
}
