import { describe, expect, it } from 'vitest';
import { calculateActivePage } from '@/lib/pdf/active-page';

describe('active page calculation', () => {
  const pages = [
    { pageNumber: 1, top: 0, bottom: 800, height: 800 },
    { pageNumber: 2, top: 840, bottom: 1840, height: 1000 },
    { pageNumber: 3, top: 1880, bottom: 2680, height: 800 },
  ];

  it('chooses the page containing the viewport center across mixed page sizes', () => {
    expect(calculateActivePage(pages, 700, 600).pageNumber).toBe(2);
  });

  it('chooses the closest page when the center is in a page gap', () => {
    expect(calculateActivePage(pages, 570, 600).pageNumber).toBe(2);
  });
});
