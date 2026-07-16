import { z } from 'zod';

const normalizedNumber = z.number().min(0).max(1);
export const normalizedRectSchema = z.object({
  x: normalizedNumber,
  y: normalizedNumber,
  width: normalizedNumber,
  height: normalizedNumber,
}).refine((rect) => rect.x + rect.width <= 1.001 && rect.y + rect.height <= 1.001, 'Rectangle exceeds page bounds');

const shared = {
  documentId: z.string().min(1).max(160),
  pageNumber: z.number().int().positive().max(100_000),
};

export const pdfContextSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('page'),
    ...shared,
    pageText: z.string().max(60_000),
    pageImageDataUrl: z.string().startsWith('data:image/png;base64,').max(3_000_000).optional(),
  }),
  z.object({
    kind: z.literal('text'),
    ...shared,
    selectedText: z.string().min(1).max(20_000),
    surroundingText: z.string().max(12_000).optional(),
    rects: z.array(normalizedRectSchema).min(1).max(200),
  }),
  z.object({
    kind: z.literal('region'),
    ...shared,
    rect: normalizedRectSchema,
    intersectingText: z.string().max(20_000).optional(),
    imageDataUrl: z.string().startsWith('data:image/png;base64,').max(3_000_000),
  }),
]);

export const chatRequestSchema = z.object({
  messages: z.array(z.unknown()).min(1).max(80),
  pdfContext: pdfContextSchema,
});
