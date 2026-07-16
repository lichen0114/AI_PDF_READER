import { describe, expect, it } from 'vitest';
import { normalizeRect, normalizedToCanvasRect, rectsIntersect, selectionBelongsToSinglePage } from '@/lib/pdf/coordinates';

describe('PDF coordinate utilities', () => {
  it('normalizes a screen rectangle to page-independent coordinates', () => {
    const rect = normalizeRect({ left: 150, top: 250, width: 200, height: 100 }, { left: 100, top: 200, width: 500, height: 1000 });
    expect(rect.x).toBeCloseTo(.1);
    expect(rect.y).toBeCloseTo(.05);
    expect(rect.width).toBeCloseTo(.4);
    expect(rect.height).toBeCloseTo(.1);
  });

  it('clamps selections to page bounds', () => {
    expect(normalizeRect({ left: 50, top: 50, width: 700, height: 1200 }, { left: 100, top: 100, width: 500, height: 900 })).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('detects rectangle intersections without treating touching edges as overlap', () => {
    expect(rectsIntersect({ x: .1, y: .1, width: .2, height: .2 }, { x: .2, y: .2, width: .2, height: .2 })).toBe(true);
    expect(rectsIntersect({ x: 0, y: 0, width: .2, height: .2 }, { x: .2, y: 0, width: .2, height: .2 })).toBe(false);
  });

  it('converts normalized crop geometry to canvas pixels', () => {
    expect(normalizedToCanvasRect({ x: .25, y: .1, width: .5, height: .2 }, 1200, 1800)).toEqual({ sx: 300, sy: 180, sw: 600, sh: 360 });
  });

  it('rejects multi-page text selections', () => {
    expect(selectionBelongsToSinglePage([3, 3])).toBe(3);
    expect(selectionBelongsToSinglePage([3, 4])).toBeNull();
  });
});
