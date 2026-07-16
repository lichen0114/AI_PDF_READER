import type { ActivePageState } from '@/types/pdf';

export type PageMeasurement = {
  pageNumber: number;
  top: number;
  bottom: number;
  height: number;
};

export function calculateActivePage(
  pages: PageMeasurement[],
  viewportTop: number,
  viewportHeight: number,
): ActivePageState {
  if (pages.length === 0) return { pageNumber: 1, visibleRatio: 0 };

  const viewportBottom = viewportTop + viewportHeight;
  const center = viewportTop + viewportHeight / 2;
  const scored = pages.map((page) => {
    const visible = Math.max(0, Math.min(page.bottom, viewportBottom) - Math.max(page.top, viewportTop));
    const ratio = page.height > 0 ? visible / page.height : 0;
    const containsCenter = center >= page.top && center <= page.bottom;
    const pageCenter = (page.top + page.bottom) / 2;
    return { ...page, ratio, containsCenter, distance: Math.abs(pageCenter - center) };
  });

  scored.sort((a, b) => Number(b.containsCenter) - Number(a.containsCenter) || a.distance - b.distance || b.ratio - a.ratio);
  return { pageNumber: scored[0].pageNumber, visibleRatio: scored[0].ratio };
}
