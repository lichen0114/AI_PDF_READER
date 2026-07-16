import { describe, expect, it } from 'vitest';
import { chatRequestSchema, pdfContextSchema } from '@/lib/ai/schemas';

describe('request schemas', () => {
  it('accepts a bounded region context', () => {
    expect(pdfContextSchema.safeParse({ kind: 'region', documentId: 'd', pageNumber: 1, rect: { x: .1, y: .2, width: .3, height: .4 }, imageDataUrl: `data:image/png;base64,${'a'.repeat(20)}` }).success).toBe(true);
  });

  it('rejects out-of-page rectangles and oversized text', () => {
    expect(pdfContextSchema.safeParse({ kind: 'text', documentId: 'd', pageNumber: 1, selectedText: 'x', rects: [{ x: .9, y: .1, width: .2, height: .1 }] }).success).toBe(false);
    expect(pdfContextSchema.safeParse({ kind: 'page', documentId: 'd', pageNumber: 1, pageText: 'x'.repeat(60_001) }).success).toBe(false);
  });

  it('requires messages and context together', () => expect(chatRequestSchema.safeParse({ messages: [] }).success).toBe(false));
});
